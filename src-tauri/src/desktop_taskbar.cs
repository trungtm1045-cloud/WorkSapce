using System;
using System.Collections.Generic;
using System.Linq;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Text;
using System.Windows.Forms;
using System.Runtime.InteropServices;

partial class Desk {
    // Arm every visible Explorer bar before changing the work areas.
    bool replaceBar;
    readonly List<TaskbarLease> leases=new List<TaskbarLease>();
    Utility guardOwner;
    [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern int GetClassName(IntPtr hwnd,StringBuilder name,int size);
    [DllImport("user32.dll")]static extern bool RegisterHotKey(IntPtr h,int id,uint mods,uint key);
    [DllImport("user32.dll")]static extern bool UnregisterHotKey(IntPtr h,int id);
    static bool ExplorerBar(IntPtr hwnd){
        var cls=new StringBuilder(96);
        GetClassName(hwnd,cls,cls.Capacity);
        if(cls.ToString()!="Shell_TrayWnd"&&cls.ToString()!="Shell_SecondaryTrayWnd")return false;
        uint pid;GetWindowThreadProcessId(hwnd,out pid);
        try{
            using(var p=Process.GetProcessById((int)pid))
                return String.Equals(p.MainModule.FileName,Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows),"explorer.exe"),StringComparison.OrdinalIgnoreCase);
        }catch(Exception){return false;}
    }
    static IntPtr FindBar(string monitor){
        IntPtr result=IntPtr.Zero;
        EnumWindows((h,l)=>{
            if(IsWindowVisible(h)&&ExplorerBar(h)&&Screen.FromHandle(h).DeviceName==monitor){result=h;return false;}
            return true;
        },IntPtr.Zero);
        return result;
    }
    [StructLayout(LayoutKind.Sequential)]struct Area {
        public int left,top,right,bottom;
    }
    [StructLayout(LayoutKind.Sequential)]struct MonitorData {
        public int size;public Area bounds,work;public uint flags;
    }
    [DllImport("user32.dll")]static extern IntPtr MonitorFromWindow(IntPtr hwnd,uint flags);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern bool GetMonitorInfo(IntPtr monitor,ref MonitorData info);
    [DllImport("user32.dll")]static extern bool GetWindowRect(IntPtr hwnd,out Area rect);
    [DllImport("user32.dll")]static extern bool IsZoomed(IntPtr hwnd);
    [DllImport("user32.dll")]static extern bool SetWindowPos(IntPtr h,IntPtr after,int x,int y,int width,int height,uint flags);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern bool SystemParametersInfo(uint action,uint param,ref Area rect,uint flags);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern bool SendNotifyMessage(IntPtr hwnd,uint msg,IntPtr w,IntPtr l);
    sealed class WorkArea {
        readonly IntPtr monitor;
        readonly Area original,expanded,bounds;
        MonitorData Read(){
            var m=new MonitorData{size=Marshal.SizeOf(typeof(MonitorData))};
            if(!GetMonitorInfo(monitor,ref m))throw new InvalidOperationException("Monitor unavailable");
            return m;
        }
        public WorkArea(IntPtr bar){
            monitor=MonitorFromWindow(bar,2);
            var m=Read();original=m.work;expanded=original;bounds=m.bounds;
            Area r;
            if(!GetWindowRect(bar,out r))return;
            // Release only the strip reserved by this Explorer taskbar.
            if(r.right-r.left>r.bottom-r.top){
                if(r.top==original.bottom&&r.bottom==bounds.bottom)expanded.bottom=bounds.bottom;
                if(r.bottom==original.top&&r.top==bounds.top)expanded.top=bounds.top;
            }else{
                if(r.left==original.right&&r.right==bounds.right)expanded.right=bounds.right;
                if(r.right==original.left&&r.left==bounds.left)expanded.left=bounds.left;
            }
        }
        public void Set(bool expand){
            if(original.Equals(expanded))return;
            MonitorData now;
            try{now=Read();}catch(InvalidOperationException){return;}
            if(!bounds.Equals(now.bounds)||!now.work.Equals(expand?original:expanded))return;
            var target=expand?expanded:original;
            // Explorer re-reserves the hidden taskbar on a global settings broadcast.
            // Notify maximized apps directly while the bar is hidden.
            if(!SystemParametersInfo(47,0,ref target,0))return;
            if(!expand)SendNotifyMessage(new IntPtr(0xffff),26,new IntPtr(47),IntPtr.Zero);
            Area from=now.work;
            EnumWindows((hwnd,unused)=>{
                Area r;
                if(!IsZoomed(hwnd)||!IsWindowVisible(hwnd)||MonitorFromWindow(hwnd,0)!=monitor||
                    !GetWindowRect(hwnd,out r))return true;
                // Keep the invisible resize border. Skip snapped, fullscreen and
                // already resized windows. No activate, z-order or restore changes.
                if(Math.Abs(r.left-from.left)>24||Math.Abs(r.right-from.right)>24||
                   Math.Abs(r.top-from.top)>24||Math.Abs(r.bottom-from.bottom)>24||
                   (expand&&r.Equals(bounds)))return true;
                r.left+=target.left-from.left;r.top+=target.top-from.top;
                r.right+=target.right-from.right;r.bottom+=target.bottom-from.bottom;
                SetWindowPos(hwnd,IntPtr.Zero,r.left,r.top,r.right-r.left,r.bottom-r.top,0x4014);
                return true;
            },IntPtr.Zero);
        }
    }
    static void Restore(IntPtr h,WorkArea area){
        if(area!=null)area.Set(false);
        if(ExplorerBar(h)&&!IsWindowVisible(h))ShowWindowAsync(h,4);
    }
    // Pipe EOF covers a crash, forced termination and a normal shutdown.
    // This entry point can only show an existing Explorer bar, never hide one.
    static void Watch(string[] args){
        if(args.Length<2)return;
        var all=new List<TaskbarLease>();
        foreach(string text in args.Skip(1)){
            long raw;if(!Int64.TryParse(text,out raw))return;
            var h=new IntPtr(raw);
            if(h==IntPtr.Zero)continue;
            if(!ExplorerBar(h))return;
            all.Add(new TaskbarLease(h));
        }
        try{
            using(var output=new StreamWriter(Console.OpenStandardOutput()))
            using(var input=Console.OpenStandardInput()){
                output.WriteLine("ready");output.Flush();
                input.ReadByte();
            }
        }finally{foreach(var lease in all)try{lease.Dispose();}catch(Exception){}}
    }
    sealed class TaskbarLease : IDisposable {
        readonly IntPtr bar;
        readonly WorkArea area;
        public long Handle{get{return bar.ToInt64();}}
        public TaskbarLease(IntPtr h){bar=h;area=new WorkArea(h);}
        int reshow;
        public bool Maintain(){
            if(!ExplorerBar(bar))return false;
            if(!IsWindowVisible(bar)){reshow=0;return true;}
            // Explorer can re-show a different monitor's bar after SPI_SETWORKAREA.
            if(++reshow>2)return false;
            ShowWindowAsync(bar,0);
            return true;
        }
        public void Hide(){
            if(!ExplorerBar(bar))throw new InvalidOperationException("Windows taskbar");
            if(IsWindowVisible(bar))ShowWindowAsync(bar,0);
        }
        public void Expand(){
            if(!System.Threading.SpinWait.SpinUntil(()=>!IsWindowVisible(bar),450))
                throw new InvalidOperationException("Explorer · SW_HIDE");
            area.Set(true);
        }
        public void Dispose(){Restore(bar,area);}
    }
    Process guard;
    bool GuardAlive{get{return guard!=null&&!guard.HasExited;}}
    void StartGuard(){
            var info=new ProcessStartInfo(Application.ExecutablePath,"--restore-bar "+String.Join(" ",leases.Select(l=>l.Handle.ToString()))){
                UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true
            };
            guard=Process.Start(info);
            var ready=guard.StandardOutput.ReadLineAsync();
            if(!ready.Wait(3000)||ready.Result!="ready"||!GuardAlive)throw new InvalidOperationException("Desktop guard");
        }
    void ReleaseBar(){
        if(guardOwner!=null&&!guardOwner.IsDisposed)UnregisterHotKey(guardOwner.Handle,701);
        guardOwner=null;
        if(guard!=null){
            try{guard.StandardInput.Close();guard.WaitForExit(500);}catch(Exception){}
            finally{guard.Dispose();guard=null;}
        }
        foreach(var lease in leases)try{lease.Dispose();}catch(Exception){}
        leases.Clear();
    }
    void CheckBars(){
        if((leases.Count>0&&!GuardAlive)||leases.Any(l=>!l.Maintain())||strips.Any(s=>!s.view.Visible)){
            StopDock();replaceBar=false;ShowSettings();
            if(tray!=null)tray.ShowBalloonTip(3500,"Desktop",T("Thanh Windows đã được khôi phục do Explorer hoặc thanh nổi thay đổi.","Windows taskbar restored after a change to Explorer or the dock.","已恢复 Windows 任务栏。","Windows タスクバーを復元しました。"),ToolTipIcon.Warning);
        }
    }
    void TakeBar(Utility dock){
        if(!RegisterHotKey(dock.Handle,701,0x4003,(uint)Keys.F10))throw new InvalidOperationException("Ctrl + Alt + F10");
        guardOwner=dock;
        dock.RestoreRequested=()=>Post(()=>{StopDock();replaceBar=false;ShowSettings();});
        foreach(var monitor in Screen.AllScreens){
            var h=FindBar(monitor.DeviceName);
            if(h==IntPtr.Zero)continue;
            leases.Add(new TaskbarLease(h));
        }
        if(leases.Count==0)throw new InvalidOperationException("Windows taskbar unavailable");
        StartGuard();
        foreach(var lease in leases){if(!GuardAlive)throw new InvalidOperationException("Desktop guard");lease.Hide();}
        foreach(var lease in leases)lease.Expand();
        foreach(var lease in leases){if(!GuardAlive)throw new InvalidOperationException("Desktop guard");lease.Hide();}
    }
}
