using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Linq;
using System.Web.Script.Serialization;

namespace WorkSpace {
public class Binding {
    public int key, mods, action;
    // Additional non-modifier keys, in press order. Old profiles omit this field.
    public int[] extraKeys;
    public bool on;
}
public class Config {
    public bool editingShortcut;
    public int launch=-1,minutes=60,zoom=2,frames=8;
    public string ocrDir,ocrWarning;
    public string[] captions;
    public Dictionary<string,string> words;
    public string snippets="",record="GIF",logFile="";
    public bool expand;
    public Binding[] tools;
    public string accent, mouse, format;
    public string pinColor;
    public int pinWidth;
    public string unit="px",spotShape="circle",spotFill="#ffffff";
    public double cmPerPx=2.54/96;
    public int radius=85,stroke=2,shade=65,tint=0;
}
public partial class PowerTools : Control {
    const string User="user32.dll";
    delegate IntPtr Keyboard(int code, IntPtr msg, IntPtr data);
    delegate bool Visitor(IntPtr hwnd, IntPtr param);
    [DllImport(User)] static extern IntPtr SetWindowsHookEx(int id,Keyboard fn,IntPtr module,uint thread);
    [DllImport(User)] static extern bool UnhookWindowsHookEx(IntPtr hook);
    [DllImport(User)] static extern IntPtr CallNextHookEx(IntPtr hook,int code,IntPtr msg,IntPtr data);
    [DllImport(User)] static extern short GetAsyncKeyState(int key);
    [DllImport(User)] static extern void keybd_event(byte key,byte scan,uint flags,UIntPtr info);
    [DllImport(User)] static extern bool SetProcessDpiAwarenessContext(IntPtr context);
    [DllImport(User)] static extern bool EnumWindows(Visitor visitor,IntPtr arg);
    [DllImport(User)] static extern bool IsWindowVisible(IntPtr h);
    [DllImport(User)] static extern int GetWindowLong(IntPtr h,int index);
    [DllImport(User)] static extern IntPtr GetWindow(IntPtr h,int cmd);
    [DllImport(User,CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr h,StringBuilder text,int size);
    [DllImport(User)] static extern IntPtr GetForegroundWindow();
    [DllImport(User)] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport(User)] static extern bool IsIconic(IntPtr h);
    [DllImport(User)] static extern bool ShowWindowAsync(IntPtr h,int cmd);
    [DllImport(User)] static extern bool SetWindowPos(IntPtr h,IntPtr z,int x,int y,int w,int height,int flags);
    [DllImport("dwmapi.dll")] internal static extern int DwmGetWindowAttribute(IntPtr h,int attr,out int value,int size);
    [DllImport(User)] static extern bool GetWindowRect(IntPtr h,out RECT rect);
    [DllImport(User)] static extern bool IsZoomed(IntPtr h);
    [DllImport(User)] static extern uint GetDpiForWindow(IntPtr h);
    [DllImport("dwmapi.dll",EntryPoint="DwmGetWindowAttribute")]
    static extern int FrameBounds(IntPtr h,int attr,out RECT rect,int size);
    static int CornerRadius(IntPtr h){
        int preference;
        if(IsZoomed(h)||DwmGetWindowAttribute(h,33,out preference,4)!=0||preference==1)return 0;
        if(preference==0&&(GetWindowLong(h,-16)&0x00c00000)==0)return 0;
        return (int)Math.Round((preference==3?4:8)*GetDpiForWindow(h)/96.0);
    }
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int l,t,r,b; }
    volatile Config config;
    [DllImport(User)] static extern bool GetCursorPos(out Point point);
    [DllImport(User)] static extern bool PostThreadMessage(uint id,uint message,IntPtr w,IntPtr l);
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
    Keyboard callback;
    IntPtr hook;
    Dictionary<int,Binding> held=new Dictionary<int,Binding>();
    Dictionary<IntPtr,Form> pins=new Dictionary<IntPtr,Form>();
    volatile Form overlay;
    volatile WindowGrid list;
    List<IntPtr> windows=new List<IntPtr>();
    const int WsExTopmost=0x00000008;
    static int SwitchStart(List<IntPtr> handles,IntPtr foreground,bool reverse){
        int first=reverse?handles.Count-1:0;
        if(handles.Count>1&&handles[first]==foreground)return reverse?first-1:1;
        return first;
    }
    static void AddSwitchEntry(List<IntPtr> handles,List<string> titles,ref int ordinary,
                               IntPtr h,string title,int flags){
        // Stable partition in monitor Z order. Keep titles and handles paired for close/activate.
        int index=(flags&WsExTopmost)!=0?handles.Count:ordinary++;
        handles.Insert(index,h);
        titles.Insert(index,title);
    }
    static readonly int[] modifiers={18,17,16,91};
    static bool Down(int k){return GetAsyncKeyState(k)<0;}
    static int Mods(){
        return (Down(18)?1:0)|(Down(17)?2:0)|(Down(16)?4:0)|(Down(91)||Down(92)?8:0);
    }
    static void Send(int k,bool up){
        bool ext=(k>=33&&k<=46)||k==91||k==92||k==111||k==163||k==165||(k>=166&&k<=183);
        keybd_event((byte)k,0,(uint)((ext?1:0)|(up?2:0)),UIntPtr.Zero);
    }
    static void Replace(Binding b,bool up){
        if(!up)for(int i=0;i<4;i++)if((b.mods&(1<<i))!=0)Send(modifiers[i],false);
        if(up&&b.extraKeys!=null)for(int i=b.extraKeys.Length-1;i>=0;i--)Send(b.extraKeys[i],true);
        Send(b.action,up);
        if(!up&&b.extraKeys!=null)foreach(int key in b.extraKeys)Send(key,false);
        if(up)for(int i=3;i>=0;i--)if((b.mods&(1<<i))!=0)Send(modifiers[i],true);
    }
    // Only defer keys that match an enabled multi-key shortcut. Never replay
    // an unfinished shortcut into a different window.
    sealed class Chord {
        internal readonly List<int> prefix=new List<int>(2);
        internal IntPtr owner;
        internal int mods;
        internal int Match(Binding[] tools,int key,int mask,bool overlayOpen){
            int partial=-1;
            for(int i=0;i<tools.Length;i++){
                if(i>0&&overlayOpen)break;
                Binding b=tools[i];
                if(!b.on||b.action!=0||Retired(i)||mask!=b.mods&&!(i==0&&(b.mods|4)==mask))continue;
                int n=b.extraKeys==null?0:b.extraKeys.Length;
                if(n<prefix.Count||n>2||b.key!=(prefix.Count==0?key:prefix[0]))continue;
                if(prefix.Count==2&&b.extraKeys[0]!=prefix[1])continue;
                if(prefix.Count>0&&b.extraKeys[prefix.Count-1]!=key)continue;
                if(n==prefix.Count)return i;
                partial=-2;
            }
            return partial;
        }
        internal void Flush(){
            if(prefix.Count==0)return;
            if(owner==GetForegroundWindow()&&mods==Mods()){
                foreach(int key in prefix)Send(key,false);
                for(int i=prefix.Count-1;i>=0;i--)Send(prefix[i],true);
            }
            prefix.Clear();
        }
    }
    readonly Chord chord=new Chord();
    IntPtr Filter(int code,IntPtr msg,IntPtr data){
        if(code>=0 && (Marshal.ReadInt32(data,8)&16)==0){
            int k=Marshal.ReadInt32(data);
            bool up=(msg.ToInt32()&1)!=0;
            Binding b;
            var snapshot=config;
            var bindings=snapshot.tools;
            if(chord.prefix.Count>0){
                if(chord.owner!=GetForegroundWindow())chord.prefix.Clear();
                else if(up&&(chord.prefix.Contains(k)||ModifierBit(k)!=0))chord.Flush();
            }
            if(up && bindings[0].on && (ModifierBit(k)&bindings[0].mods)!=0)
                BeginInvoke(new Action(Choose));
            if(held.TryGetValue(k,out b)){
                if(up){
                    held.Remove(k);
                    if(b.action>0)Replace(b,true);
                }else if(b.action>0)Send(b.extraKeys!=null&&b.extraKeys.Length>0?b.extraKeys[b.extraKeys.Length-1]:b.action,false);
                return (IntPtr)1;
            }
            if(snapshot.editingShortcut){
                uint pid;
                GetWindowThreadProcessId(GetForegroundWindow(),out pid);
                if(pid==AppPid)return CallNextHookEx(hook,code,msg,data);
            }
            if(!up){
                int mods=Mods();
                // LLKHF_ALTDOWN belongs to this event even during a rapid Alt+Tab.
                if((Marshal.ReadInt32(data,8)&0x20)!=0)mods|=1;
                if(chord.prefix.Count>0&&chord.mods!=mods)chord.Flush();
                int match=chord.Match(bindings,NormalKey(k),mods,overlay!=null&&list==null);
                if(match==-1&&chord.prefix.Count>0){
                    chord.Flush();
                    match=chord.Match(bindings,NormalKey(k),mods,overlay!=null&&list==null);
                }
                if(match==-2){
                    chord.owner=GetForegroundWindow();chord.mods=mods;
                    chord.prefix.Add(k);held[k]=new Binding();
                    return (IntPtr)1;
                }
                if(match>=0)chord.prefix.Clear();
                if(ExpandSnippet(k,mods)){
                    held[k]=new Binding();
                    return (IntPtr)1;
                }
                for(int i=0;i<bindings.Length;i++){
                    if(i>0&&overlay!=null&&list==null)break;
                    b=bindings[i];
                    if(!b.on || (b.action==0?i!=match:b.key!=NormalKey(k)))continue;
                    held[k]=b;
                    if(b.action>0)Replace(b,false);
                    else {
                        // A consumed shortcut should not open Start or the Alt menu on release.
                        if((mods&9)!=0){Send(0xE8,false);Send(0xE8,true);}
                        int index=i;
                        Point cursor;
                        GetCursorPos(out cursor);
                        BeginInvoke(new Action(delegate{ActivateTool(index,(mods&4)!=0,cursor);}));
                    }
                    return (IntPtr)1;
                }
            }
        }
        return CallNextHookEx(hook,code,msg,data);
    }
    static int NormalKey(int k){return k>=160&&k<=165?16+(k-160)/2:k;}
    static int ModifierBit(int k){
        switch(NormalKey(k)){
            case 16:return 4;
            case 17:return 2;
            case 18:return 1;
            case 91:case 92:return 8;
            default:return 0;
        }
    }
    void ActivateTool(int i,bool reverse,Point cursor){
        if(i==0){
            if(overlay!=null&&list==null)overlay.Close();
            Switch(reverse,cursor);return;
        }
        if(overlay!=null)return;
        if(i==1){Pin(GetForegroundWindow());return;}
        if(i>=7){LaunchExtra(i);return;}
        overlay=i==5?(Form)new Spotlight(config):new CanvasTool(i,config);
        overlay.FormClosed+=delegate{overlay=null;};
        overlay.Show();overlay.Activate();
    }
    void Pin(IntPtr h){
        Form border;
        if(pins.TryGetValue(h,out border)){border.Close();return;}
        if(h==IntPtr.Zero || (GetWindowLong(h,-20)&8)!=0 || !SetWindowPos(h,(IntPtr)(-1),0,0,0,0,19))return;
        border=new Frame();
        pins.Add(h,border);
        border.BackColor=ColorTranslator.FromHtml(config.pinColor??config.accent);
        Timer timer=new Timer{Interval=16};
        Rectangle last=Rectangle.Empty;
        int lastWidth=0,lastRadius=-1;
        timer.Tick+=delegate{
            RECT r;
            if(FrameBounds(h,9,out r,16)!=0&&!GetWindowRect(h,out r)){border.Close();return;}
            int cloaked;
            if(IsIconic(h)||!IsWindowVisible(h)||(DwmGetWindowAttribute(h,14,out cloaked,4)==0&&cloaked!=0)){
                border.Hide();return;
            }
            Rectangle bounds=Rectangle.FromLTRB(r.l,r.t,r.r,r.b);
            if(bounds.Width<10||bounds.Height<10)return;
            if(!bounds.IntersectsWith(SystemInformation.VirtualScreen)){border.Hide();return;}
            int thickness=config.pinWidth>0?Math.Min(10,config.pinWidth):3;
            int radius=Math.Min(CornerRadius(h),Math.Min(bounds.Width,bounds.Height)/2);
            // DWM reports the visible frame. Keep its entire interior clear.
            bounds.Inflate(thickness,thickness);
            if(last!=bounds)border.Bounds=bounds;
            if(last.Size!=bounds.Size||lastWidth!=thickness||lastRadius!=radius){
                var outer=border.ClientRectangle;
                var inner=Rectangle.Inflate(outer,-thickness,-thickness);
                Region ring;
                using(var path=WindowGrid.Round(outer,radius+thickness))ring=new Region(path);
                if(inner.Width>0&&inner.Height>0)
                    using(var path=WindowGrid.Round(inner,radius))ring.Exclude(path);
                border.Region=ring;
                lastWidth=thickness;lastRadius=radius;
            }
            last=bounds;
            if(!border.Visible)border.Show();
        };
        border.FormClosed+=delegate{
            timer.Dispose();pins.Remove(h);
            SetWindowPos(h,(IntPtr)(-2),0,0,0,0,19);
        };
        timer.Start();
    }
    class Frame:Form {
        [DllImport(User)] static extern bool SetLayeredWindowAttributes(IntPtr window,uint key,byte alpha,uint flags);
        protected override void OnHandleCreated(EventArgs e){
            base.OnHandleCreated(e);
            SetLayeredWindowAttributes(Handle,0,255,2);
        }
        public Frame(){TopMost=true;ShowInTaskbar=false;FormBorderStyle=FormBorderStyle.None;StartPosition=FormStartPosition.Manual;}
        protected override bool ShowWithoutActivation {get{return true;}}
        protected override CreateParams CreateParams {get{var cp=base.CreateParams;cp.ExStyle|=0x080800A0;return cp;}}
    }
    void Choose(){
        if(list==null||windows.Count==0)return;
        IntPtr h=windows[list.SelectedIndex];
        overlay.Close();
        if(IsIconic(h))ShowWindowAsync(h,9);
        SetForegroundWindow(h);
    }
    string switchMonitor;
    void Switch(bool reverse,Point cursor){
        var screen=Screen.FromPoint(cursor);
        if(list!=null&&switchMonitor!=screen.DeviceName)list.Close();
        if(list!=null){
            list.MoveSelection(reverse?-1:1);
            return;
        }
        if(overlay!=null)return;
        switchMonitor=screen.DeviceName;
        var names=new List<string>();
        windows.Clear();
        int ordinary=0;
        EnumWindows(delegate(IntPtr h,IntPtr arg){
            int cloaked;
            int flags=GetWindowLong(h,-20);
            if(!IsWindowVisible(h)||(flags&0x08000080)!=0 || (GetWindow(h,4)!=IntPtr.Zero&&(flags&0x40000)==0)
                || Screen.FromHandle(h).DeviceName!=screen.DeviceName)return true;
            if(DwmGetWindowAttribute(h,14,out cloaked,4)==0&&cloaked!=0)return true;
            var title=new StringBuilder(512);
            if(GetWindowText(h,title,512)>0&&title.ToString()!="Program Manager"){
                AddSwitchEntry(windows,names,ref ordinary,h,title.ToString(),flags);
            }
            return true;
        },IntPtr.Zero);
        if(windows.Count==0)return;
        var area=screen.WorkingArea;
        int initial=SwitchStart(windows,GetForegroundWindow(),reverse);
        list=new WindowGrid(area,windows,names,initial,Choose);
        overlay=list;
        overlay.FormClosed+=delegate{overlay=null;list=null;};
        overlay.Show();overlay.Activate();
        if(list!=null&&(Mods()&config.tools[0].mods)!=config.tools[0].mods)Choose();
    }
    void UpdateSettings(Config next){
        config=next;
        ConfigureExtras();
        foreach(var border in pins.Values.ToArray()){
            if(!config.tools[1].on)border.Close();
            else border.BackColor=ColorTranslator.FromHtml(config.pinColor??config.accent);
        }
        if(overlay!=null)overlay.Close();
    }
    public static Icon Logo;
    internal static uint AppPid;
    internal static readonly uint HostPid=(uint)System.Diagnostics.Process.GetCurrentProcess().Id;
    public static void Run(string json,string logo,uint appPid){
        AppPid=appPid;
        using(var stream=new System.IO.MemoryStream(Convert.FromBase64String(logo)))Logo=new Icon(stream,32,32);
        try{SetProcessDpiAwarenessContext((IntPtr)(-4));}catch(EntryPointNotFoundException){}
        using(var host=new PowerTools()){
            host.config=new JavaScriptSerializer().Deserialize<Config>(json);
            IntPtr handle=host.Handle;
            // Keep keyboard delivery independent of DWM, screen copies and modal dialogs.
            uint keyboardId=0;
            var ready=new System.Threading.ManualResetEventSlim(false);
            var keyboard=new System.Threading.Thread(delegate(){
                keyboardId=GetCurrentThreadId();
                host.callback=host.Filter;
                host.hook=SetWindowsHookEx(13,host.callback,IntPtr.Zero,0);
                ready.Set();
                if(host.hook==IntPtr.Zero)return;
                try{Application.Run();}
                finally{
                    UnhookWindowsHookEx(host.hook);
                    foreach(var b in host.held.Values)if(b.action>0)Replace(b,true);
                }
            });
            keyboard.IsBackground=true;
            keyboard.SetApartmentState(System.Threading.ApartmentState.STA);
            keyboard.Start();
            ready.Wait();
            if(host.hook==IntPtr.Zero)throw new Exception("Windows keyboard hook unavailable");
            var reader=new System.Threading.Thread(delegate(){
                string line;
                while((line=Console.ReadLine())!=null){
                    var next=new JavaScriptSerializer().Deserialize<Config>(line);
                    host.BeginInvoke(new Action(delegate{host.UpdateSettings(next);}));
                }
                host.BeginInvoke(new Action(Application.ExitThread));
            });
            reader.IsBackground=true;reader.Start();
            host.ConfigureExtras();
            Console.WriteLine("READY");
            try{Application.Run();}
            finally{
                host.StopExtras();
                PostThreadMessage(keyboardId,0x12,IntPtr.Zero,IntPtr.Zero);
                keyboard.Join(500);
                foreach(var border in host.pins.Values.ToArray())border.Close();
            }
        }
    }
}

class WindowGrid : Form {
    [StructLayout(LayoutKind.Sequential)]
    internal struct Thumbnail {
        public uint flags;
        public int left,top,right,bottom;
        public int sourceLeft,sourceTop,sourceRight,sourceBottom;
        public byte opacity;
        public int visible,clientOnly;
    }
    [DllImport("dwmapi.dll")] internal static extern int DwmRegisterThumbnail(IntPtr dest,IntPtr source,out IntPtr thumb);
    [DllImport("dwmapi.dll")] internal static extern int DwmUnregisterThumbnail(IntPtr thumb);
    [DllImport("dwmapi.dll")] internal static extern int DwmQueryThumbnailSourceSize(IntPtr thumb,out Size size);
    [DllImport("dwmapi.dll")] internal static extern int DwmUpdateThumbnailProperties(IntPtr thumb,ref Thumbnail props);
    [DllImport("user32.dll",EntryPoint="GetClassLongPtrW")] static extern IntPtr ClassIcon(IntPtr h,int index);
    [DllImport("user32.dll")] static extern IntPtr SendMessageTimeout(IntPtr h,uint msg,IntPtr param,IntPtr data,uint flags,uint timeout,out IntPtr result);
    [DllImport("user32.dll",SetLastError=true)]static extern bool PostMessage(IntPtr hwnd,uint msg,IntPtr wParam,IntPtr lParam);
    [DllImport("user32.dll")]static extern bool IsWindowVisible(IntPtr h);
    readonly List<uint> owners=new List<uint>();
    readonly Timer cleanup=new Timer{Interval=180};
    int closeHover=-1;
    readonly List<IntPtr> handles;
    readonly List<string> titles;
    readonly Action choose;
    readonly Dictionary<int,IntPtr> previews=new Dictionary<int,IntPtr>();
    readonly Dictionary<int,Icon> icons=new Dictionary<int,Icon>();
    readonly int columns,capacity,tileWidth,tileHeight;
    int first,hover=-1;
    public int SelectedIndex {get;private set;}
    public WindowGrid(Rectangle area,List<IntPtr> windows,List<string> names,int selected,Action accept){
        Icon=PowerTools.Logo;
        handles=windows;titles=names;choose=accept;
        foreach(var h in handles){uint pid;PowerTools.GetWindowThreadProcessId(h,out pid);owners.Add(pid);}
        cleanup.Tick+=delegate{Prune();};
        SelectedIndex=selected;
        TopMost=true;ShowInTaskbar=false;FormBorderStyle=FormBorderStyle.None;
        StartPosition=FormStartPosition.Manual;DoubleBuffered=true;
        BackColor=Color.FromArgb(34,37,43);ForeColor=Color.White;
        Font=new Font("Segoe UI",10);
        int width=area.Width*9/10-32,height=area.Height*8/10-32;
        int maxColumns=Math.Max(1,width/210);
        columns=Math.Min(maxColumns,Math.Min(names.Count,(int)Math.Ceiling(Math.Sqrt(names.Count*1.55))));
        tileWidth=Math.Min(320,width/columns);
        int rows=Math.Min((names.Count+columns-1)/columns,Math.Max(1,height/150));
        tileHeight=Math.Min(tileWidth*5/8+22,height/rows);
        capacity=rows*columns;
        first=selected/capacity*capacity;
        Size=new Size(columns*tileWidth+32,rows*tileHeight+32);
        Location=new Point(area.Left+(area.Width-Width)/2,area.Top+(area.Height-Height)/2);
        using(var path=Round(ClientRectangle,16))Region=new Region(path);
    }
    internal static GraphicsPath Round(Rectangle r,int radius){
        var p=new GraphicsPath();
        if(radius==0){p.AddRectangle(r);return p;}
        int d=radius*2;
        p.AddArc(r.Left,r.Top,d,d,180,90);p.AddArc(r.Right-d,r.Top,d,d,270,90);
        p.AddArc(r.Right-d,r.Bottom-d,d,d,0,90);p.AddArc(r.Left,r.Bottom-d,d,d,90,90);
        p.CloseFigure();return p;
    }
    Rectangle Tile(int i){
        int row=(i-first)/columns;
        int count=Math.Min(columns,handles.Count-first-row*columns);
        return new Rectangle(20+(columns-count)*tileWidth/2+(i-first)%columns*tileWidth,
            20+row*tileHeight,tileWidth-8,tileHeight-8);
    }
    static Icon ReadIcon(IntPtr h){
        uint pid;
        PowerTools.GetWindowThreadProcessId(h,out pid);
        if(pid==PowerTools.AppPid || pid==PowerTools.HostPid)return (Icon)PowerTools.Logo.Clone();
        IntPtr ptr=IntPtr.Zero;
        foreach(int size in new[]{1,2,0}){
            SendMessageTimeout(h,0x7f,(IntPtr)size,IntPtr.Zero,2,25,out ptr);
            if(ptr!=IntPtr.Zero)break;
        }
        if(ptr==IntPtr.Zero&&IntPtr.Size==8)ptr=ClassIcon(h,-14);
        if(ptr!=IntPtr.Zero){
            try{return (Icon)Icon.FromHandle(ptr).Clone();}catch(ArgumentException){}
        }
        try{using(var process=System.Diagnostics.Process.GetProcessById((int)pid)){
            var icon=Icon.ExtractAssociatedIcon(process.MainModule.FileName);
            if(icon!=null)return icon;
        }}catch(Exception){}
        return (Icon)SystemIcons.Application.Clone();
    }
    void ClearPage(){
        foreach(var thumb in previews.Values)DwmUnregisterThumbnail(thumb);
        foreach(var icon in icons.Values)icon.Dispose();
        previews.Clear();icons.Clear();
    }
    void LoadPage(){
        ClearPage();
        for(int i=first;i<Math.Min(first+capacity,handles.Count);i++){
            icons[i]=ReadIcon(handles[i]);
            IntPtr thumb;
            if(DwmRegisterThumbnail(Handle,handles[i],out thumb)!=0)continue;
            Size size;
            if(DwmQueryThumbnailSourceSize(thumb,out size)!=0||size.Width<=0||size.Height<=0){
                DwmUnregisterThumbnail(thumb);continue;
            }
            var r=Tile(i);
            double scale=Math.Min((r.Width-24.0)/size.Width,(r.Height-50.0)/size.Height);
            int w=(int)(size.Width*scale),h=(int)(size.Height*scale);
            int x=r.X+(r.Width-w)/2,y=r.Y+38+(r.Height-50-h)/2;
            var props=new Thumbnail{flags=1|8,left=x,top=y,right=x+w,bottom=y+h,visible=1};
            if(DwmUpdateThumbnailProperties(thumb,ref props)==0)previews[i]=thumb;
            else DwmUnregisterThumbnail(thumb);
        }
        Invalidate();
    }
    protected override void OnShown(EventArgs e){base.OnShown(e);LoadPage();cleanup.Start();}
    bool Current(int i){
        uint pid;
        return PowerTools.GetWindowThreadProcessId(handles[i],out pid)!=0&&pid==owners[i]&&IsWindowVisible(handles[i]);
    }
    void Prune(){
        bool changed=false;
        for(int i=handles.Count-1;i>=0;i--){
            if(Current(i))continue;
            if(i<SelectedIndex)SelectedIndex--;
            handles.RemoveAt(i);titles.RemoveAt(i);owners.RemoveAt(i);changed=true;
        }
        if(!changed)return;
        if(handles.Count==0){cleanup.Stop();Close();return;}
        SelectedIndex=Math.Min(SelectedIndex,handles.Count-1);
        first=SelectedIndex/capacity*capacity;hover=closeHover=-1;LoadPage();
    }
    Rectangle CloseBox(int i){var r=Tile(i);return new Rectangle(r.Right-32,r.Top+5,26,26);}
    void RequestClose(int i){
        if(!Current(i)){Prune();return;}
        // WM_CLOSE preserves the application's save/cancel flow. Never kill a process.
        if(!PostMessage(handles[i],0x10,IntPtr.Zero,IntPtr.Zero))System.Media.SystemSounds.Beep.Play();
    }
    protected override void OnFormClosed(FormClosedEventArgs e){cleanup.Dispose();ClearPage();base.OnFormClosed(e);}
    protected override void OnDeactivate(EventArgs e){base.OnDeactivate(e);if(Visible&&!Disposing)Close();}
    public void MoveSelection(int step){
        SelectedIndex=(SelectedIndex+step+handles.Count)%handles.Count;
        hover=closeHover=-1;
        int page=SelectedIndex/capacity*capacity;
        if(first!=page){first=page;LoadPage();}
        else Invalidate();
    }
    protected override bool ProcessCmdKey(ref Message msg,Keys keys){
        switch(keys&Keys.KeyCode){
            case Keys.Escape:Close();return true;
            case Keys.Enter:choose();return true;
            case Keys.X:RequestClose(SelectedIndex);return true;
            case Keys.Left:MoveSelection(-1);return true;
            case Keys.Right:MoveSelection(1);return true;
            case Keys.Up:MoveSelection(-columns);return true;
            case Keys.Down:MoveSelection(columns);return true;
        }
        return base.ProcessCmdKey(ref msg,keys);
    }
    int Hit(Point p){
        for(int i=first;i<Math.Min(first+capacity,handles.Count);i++)if(Tile(i).Contains(p))return i;
        return -1;
    }
    protected override void OnMouseMove(MouseEventArgs e){
        int i=Hit(e.Location);
        int close=i>=0&&CloseBox(i).Contains(e.Location)?i:-1;
        if(hover!=i||closeHover!=close){hover=i;closeHover=close;Cursor=close>=0?Cursors.Hand:Cursors.Default;Invalidate();}
    }
    protected override void OnMouseClick(MouseEventArgs e){
        int i=Hit(e.Location);
        if(i<0||e.Button!=MouseButtons.Left)return;
        if(CloseBox(i).Contains(e.Location)){RequestClose(i);return;}
        SelectedIndex=i;choose();
    }
    protected override void OnPaint(PaintEventArgs e){
        var g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;
        for(int i=first;i<Math.Min(first+capacity,handles.Count);i++){
            var r=Tile(i);
            using(var path=Round(r,10))
            using(var brush=new SolidBrush(i==SelectedIndex?Color.FromArgb(88,97,112):
                i==hover?Color.FromArgb(63,69,78):Color.FromArgb(42,46,53)))g.FillPath(brush,path);
            Icon icon;
            if(icons.TryGetValue(i,out icon)){
                g.DrawIcon(icon,new Rectangle(r.X+12,r.Y+9,20,20));
                if(!previews.ContainsKey(i))g.DrawIcon(icon,new Rectangle(r.X+r.Width/2-24,r.Y+r.Height/2-12,48,48));
            }
            var box=CloseBox(i);
            if(closeHover==i)using(var path=Round(box,6))g.FillPath(Brushes.Firebrick,path);
            using(var pen=new Pen(closeHover==i?Color.White:Color.Gainsboro,1.6f)){
                g.DrawLine(pen,box.Left+8,box.Top+8,box.Right-8,box.Bottom-8);
                g.DrawLine(pen,box.Left+8,box.Bottom-8,box.Right-8,box.Top+8);
            }
            TextRenderer.DrawText(g,titles[i],Font,new Rectangle(r.X+39,r.Y+3,r.Width-76,32),ForeColor,
                TextFormatFlags.SingleLine|TextFormatFlags.EndEllipsis|TextFormatFlags.VerticalCenter|TextFormatFlags.NoPrefix);
        }
    }
}

class CanvasTool:Form {
    public Action<Rectangle,Bitmap> Selected;
    readonly int tool;
    readonly Bitmap desktop;
    readonly Config config;
    readonly Color accent;

    Point mouse,start;
    Rectangle selection;
    bool dragging;
    int mode;

    string unit;
    static readonly string[] Units={"px","cm","mm","in"};
    static readonly Keys[] DrawKeys={Keys.P,Keys.R,Keys.O,Keys.S,Keys.A,Keys.T,Keys.K};
    Color ink=Color.OrangeRed;
    Panel bar;
    readonly ToolTip hints=new ToolTip();
    class Mark {
        public Point a,b;
        public Color color;
        public int shape;
        public string text;
        public List<Point> points=new List<Point>();
    }
    List<Mark> marks=new List<Mark>();
    Mark draft;
    public CanvasTool(int kind,Config settings){
        Icon=PowerTools.Logo;tool=kind;config=settings;
        unit=kind==3&&Units.Contains(settings.unit)?settings.unit:"px";
        accent=ColorTranslator.FromHtml(settings.accent);
        FormBorderStyle=FormBorderStyle.None;StartPosition=FormStartPosition.Manual;
        TopMost=true;ShowInTaskbar=false;KeyPreview=true;DoubleBuffered=true;
        Bounds=SystemInformation.VirtualScreen;
        Cursor=Cursors.Cross;
        mouse=PointToClient(Cursor.Position);
        desktop=new Bitmap(Width,Height);
        using(var g=Graphics.FromImage(desktop))g.CopyFromScreen(Location,Point.Empty,Size);
        if(kind==3)Toolbar();
        if(kind==12){selection=ClientRectangle;Toolbar();}
    }
    protected override void Dispose(bool disposing){
        if(disposing){hints.Dispose();if(desktop!=null)desktop.Dispose();}
        base.Dispose(disposing);
    }
    void Toolbar(){
        var area=Screen.FromPoint(Cursor.Position).WorkingArea;
        var names=tool==3?new[]{"\u25a1","","","","","",unit,"\u00d7"}:
            new[]{"\u270e","\u25a1","\u25cb","\u2606","\u2197","T","\u25cf","\u21b6","\u2750","\u21e9","\u00d7"};
        var tips=tool==3?new[]{"Rectangle (Ctrl+1)","Width + height (Ctrl+2)","Width (Ctrl+3)","Height (Ctrl+4)",
            "Circle (Ctrl+5)","Ellipse (Ctrl+6)","Change unit (U)","Close (Esc)"}:
            new[]{"Pen (P)","Rectangle (R)","Ellipse (O)","Star (S)","Arrow (A)","Text (T)",
                "Color (K)","Undo (Ctrl+Z)","Copy (Ctrl+C)","Save PNG (Ctrl+S)","Close (Esc)"};
        hints.InitialDelay=200;hints.ReshowDelay=80;
        int w=Math.Min(44,(area.Width-12)/names.Length);
        bar=new Panel{Size=new Size(w*names.Length,38),BackColor=Color.FromArgb(30,33,38)};
        int x=tool==3?area.Left-Left+(area.Width-bar.Width)/2:selection.Right-bar.Width;
        int y=tool==3?area.Top-Top+18:selection.Bottom+6;
        if(y+40>area.Bottom-Top)y=Math.Max(area.Top-Top,selection.Top-44);
        bar.Location=new Point(Math.Max(area.Left-Left,Math.Min(x,area.Right-Left-bar.Width)),y);
        for(int i=0;i<names.Length;i++){
            int index=i;
            var button=new Button{Text=names[i],Left=i*w,Width=w,Height=38,FlatStyle=FlatStyle.Flat,TabStop=false};
            button.Font=new Font("Segoe UI Symbol",tool==3&&i==6?10:15);
            button.AccessibleName=tips[i];
            hints.SetToolTip(button,tips[i]);
            if(tool==3&&i>=1&&i<=5)
                button.Paint+=delegate(object sender,PaintEventArgs e){RulerIcon(e.Graphics,button,index);};
            button.FlatAppearance.BorderSize=0;
            button.Click+=delegate{Command(index);};
            bar.Controls.Add(button);
        }
        Controls.Add(bar);Highlight();
    }
    static void RulerIcon(Graphics g,Button b,int index){
        g.SmoothingMode=SmoothingMode.AntiAlias;
        int x=b.Width/2,y=b.Height/2;
        using(var pen=new Pen(b.ForeColor,1.6f)){
            if(index>=4){
                int h=index==4?10:6;
                g.DrawEllipse(pen,x-10,y-h,20,2*h);return;
            }
            pen.StartCap=pen.EndCap=LineCap.ArrowAnchor;
            if(index!=3)g.DrawLine(pen,x-11,y,x+11,y);
            if(index!=2)g.DrawLine(pen,x,y-11,x,y+11);
        }
    }
    void Highlight(){
        for(int i=0;i<bar.Controls.Count;i++){
            bar.Controls[i].ForeColor=i==mode?Color.Black:Color.White;
            bar.Controls[i].BackColor=i==mode?accent:bar.BackColor;
            if(tool==4&&i==6)bar.Controls[i].ForeColor=ink;
        }
    }
    void Command(int index){
        if(index==bar.Controls.Count-1){Close();return;}
        if(tool==3&&index==6){
            unit=Units[(Array.IndexOf(Units,unit)+1)%Units.Length];
            bar.Controls[index].Text=unit;
        }else if(index<6){
            if(tool==3&&mode!=index)selection=Rectangle.Empty;
            mode=index;
        }
        else if(index==6){
            using(var d=new ColorDialog{Color=ink,FullOpen=true})
                if(d.ShowDialog(this)==DialogResult.OK)ink=d.Color;
        }else if(index==7){if(marks.Count>0)marks.RemoveAt(marks.Count-1);}
        else Export(index==9);
        if(!IsDisposed){Highlight();Invalidate();}
    }
    void Export(bool save){
        try{
            using(var image=desktop.Clone(selection,desktop.PixelFormat)){
                using(var g=Graphics.FromImage(image)){
                    g.TranslateTransform(-selection.Left,-selection.Top);
                    DrawMarks(g);
                }
                if(save){
                    using(var d=new SaveFileDialog{Filter="PNG|*.png",FileName="WorkSpace-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+".png"}){
                        if(d.ShowDialog(this)!=DialogResult.OK)return;
                        image.Save(d.FileName,System.Drawing.Imaging.ImageFormat.Png);
                    }
                }else Clipboard.SetImage(image);
            }
            Close();
        }catch(Exception e){MessageBox.Show(this,e.Message);}
    }
    protected override bool ProcessCmdKey(ref Message msg,Keys key){
        if(key==Keys.Escape){Close();return true;}
        if(dragging)return true;
        if(tool==3&&key==Keys.U){Command(6);return true;}
        if(tool==3&&key>=(Keys.Control|Keys.D1)&&key<=(Keys.Control|Keys.D6)){
            Command((int)(key&Keys.KeyCode)-49);return true;
        }
        if((tool==4||tool==12)&&bar!=null){
            int index=Array.IndexOf(DrawKeys,key);
            if(index>=0){Command(index);return true;}
            if(key==(Keys.Control|Keys.Z)){Command(7);return true;}
            if(key==(Keys.Control|Keys.C)||key==Keys.Enter){Command(8);return true;}
            if(key==(Keys.Control|Keys.S)){Command(9);return true;}
        }
        return base.ProcessCmdKey(ref msg,key);
    }
    static Rectangle Box(Point a,Point b){
        return Rectangle.FromLTRB(Math.Min(a.X,b.X),Math.Min(a.Y,b.Y),Math.Max(a.X,b.X),Math.Max(a.Y,b.Y));
    }
    Point Clamp(Point p){
        return new Point(Math.Max(0,Math.Min(p.X,Width-1)),Math.Max(0,Math.Min(p.Y,Height-1)));
    }
    string Code(Color c){
        if(config.format=="RGB")return String.Format("rgb({0}, {1}, {2})",c.R,c.G,c.B);
        if(config.format=="HLS")return String.Format("HLS({0:0}, {1:0}%, {2:0}%)",c.GetHue(),c.GetBrightness()*100,c.GetSaturation()*100);
        return String.Format("#{0:X2}{1:X2}{2:X2}",c.R,c.G,c.B);
    }
    string Measurement(Rectangle r){
        double factor=unit=="px"?1:config.cmPerPx*(unit=="mm"?10:unit=="in"?1/2.54:1);
        string w=(r.Width*factor).ToString("0.####"),h=(r.Height*factor).ToString("0.####");
        return (mode==2?w:mode==3?h:mode==4?"\u00d8 "+w:w+" x "+h)+" "+unit;
    }
    void CopyMeasure(Rectangle r){
        try{Clipboard.SetText(Measurement(r));}
        catch(ExternalException ex){MessageBox.Show(this,ex.Message);}
    }
    class CopyNotice:Form {
        protected override bool ShowWithoutActivation {get{return true;}}
    }
    static void Copied(string code,Color color){
        var area=Screen.FromPoint(Cursor.Position).WorkingArea;
        var toast=new CopyNotice{TopMost=true,ShowInTaskbar=false,FormBorderStyle=FormBorderStyle.None,
            StartPosition=FormStartPosition.Manual,Size=new Size(292,44),BackColor=Color.FromArgb(28,32,39)};
        toast.Location=new Point(area.Left+(area.Width-toast.Width)/2,area.Bottom-90);
        toast.Controls.Add(new Panel{Left=12,Top=10,Size=new Size(24,24),BackColor=color});
        toast.Controls.Add(new Label{Left=46,Top=12,AutoSize=true,ForeColor=Color.White,
            Text="\u0110\u00e3 sao ch\u00e9p  "+code,Font=new Font("Segoe UI",10)});
        var timer=new Timer{Interval=1300};
        timer.Tick+=delegate{toast.Close();};
        toast.FormClosed+=delegate{timer.Dispose();};
        toast.Show();timer.Start();
    }
    protected override void OnMouseDown(MouseEventArgs e){
        if(e.Button!=MouseButtons.Left){Close();return;}
        mouse=start=Clamp(e.Location);
        if(tool==2){
            try{
                var color=desktop.GetPixel(mouse.X,mouse.Y);
                var code=Code(color);
                Clipboard.SetText(code);Close();Copied(code,color);
            }
            catch(ExternalException ex){MessageBox.Show(this,ex.Message);}
            return;
        }

        if(tool==3 && mode>=1 && mode<=3){
            CopyMeasure(Measure());return;
        }
        if((tool==4||tool==12)&&bar!=null){
            if(!selection.Contains(start))return;
            draft=new Mark{shape=mode,color=ink,a=start,b=start};
            draft.points.Add(start);
            if(mode==5){
                using(var dialog=new Form{Text="Text",StartPosition=FormStartPosition.CenterParent,ClientSize=new Size(360,38),TopMost=true}){
                    PowerTools.ThemePopup(dialog);
                    var input=new TextBox{Left=8,Top=8,Width=270};
                    var ok=new Button{Text="OK",Left=282,Top=6,DialogResult=DialogResult.OK};
                    dialog.Controls.Add(input);dialog.Controls.Add(ok);dialog.AcceptButton=ok;
                    if(dialog.ShowDialog(this)==DialogResult.OK){draft.text=input.Text;marks.Add(draft);}
                }
                draft=null;Invalidate();return;
            }
        }
        dragging=true;Capture=true;
    }
    protected override void OnMouseMove(MouseEventArgs e){

        mouse=Clamp(e.Location);
        if(dragging && draft!=null){draft.b=mouse;draft.points.Add(mouse);}
        else if(dragging){
            var end=mouse;
            if(tool==3&&mode==4){
                int dx=mouse.X-start.X,dy=mouse.Y-start.Y;
                int d=Math.Max(Math.Abs(dx),Math.Abs(dy));
                d=Math.Min(d,Math.Min(dx<0?start.X:Width-start.X,dy<0?start.Y:Height-start.Y));
                end=new Point(start.X+(dx<0?-d:d),start.Y+(dy<0?-d:d));
            }
            selection=Box(start,end);
        }
        Invalidate();
    }
    protected override void OnMouseUp(MouseEventArgs e){
        if(!dragging)return;
        OnMouseMove(e);dragging=false;Capture=false;
        if(draft!=null){marks.Add(draft);draft=null;}
        else if(selection.Width>0&&selection.Height>0){
            if(Selected!=null){
                var screen=RectangleToScreen(selection);
                using(var bitmap=desktop.Clone(selection,desktop.PixelFormat)){
                    Hide();
                    try{Selected(screen,bitmap);}finally{Close();}
                }
            }else if(tool==4)Toolbar();
            else CopyMeasure(selection);
        }
        Invalidate();
    }
    void DrawMarks(Graphics g){
        g.SmoothingMode=SmoothingMode.AntiAlias;
        foreach(var m in marks.Concat(new[]{draft})){
            if(m==null)continue;
            Rectangle r=Box(m.a,m.b);
            using(var pen=new Pen(m.color,3))
            using(var brush=new SolidBrush(m.color)){
                if(m.shape==0&&m.points.Count>1)g.DrawLines(pen,m.points.ToArray());
                if(m.shape==1)g.DrawRectangle(pen,r);
                if(m.shape==2)g.DrawEllipse(pen,r);
                if(m.shape==3){
                    var star=new PointF[10];
                    for(int n=0;n<10;n++){
                        double angle=n*Math.PI/5,scale=n%2==0?.5:.22;
                        star[n]=new PointF((float)(r.Left+r.Width*(.5+scale*Math.Sin(angle))),(float)(r.Top+r.Height*(.5-scale*Math.Cos(angle))));
                    }
                    g.DrawPolygon(pen,star);
                }
                if(m.shape==4){pen.EndCap=LineCap.ArrowAnchor;pen.Width=5;g.DrawLine(pen,m.a,m.b);}
                if(m.shape==5&&m.text!=null)using(var f=new Font("Segoe UI",16,FontStyle.Bold))g.DrawString(m.text,f,brush,m.a);
            }
        }
    }
    Rectangle Measure(){
        var c=desktop.GetPixel(mouse.X,mouse.Y);
        var screen=Screen.FromPoint(PointToScreen(mouse)).Bounds;
        screen.Offset(-Left,-Top);
        Func<int,int,int> edge=delegate(int dx,int dy){
            int x=mouse.X,y=mouse.Y,count=0;
            while(screen.Contains(x+dx,y+dy)){
                var next=desktop.GetPixel(x+dx,y+dy);
                if(Math.Abs(c.R-next.R)+Math.Abs(c.G-next.G)+Math.Abs(c.B-next.B)>32)break;
                x+=dx;y+=dy;count++;
            }
            return count;
        };
        return Rectangle.FromLTRB(mouse.X-(mode==3?0:edge(-1,0)),mouse.Y-(mode==2?0:edge(0,-1)),
            mouse.X+1+(mode==3?0:edge(1,0)),mouse.Y+1+(mode==2?0:edge(0,1)));
    }
    void LabelAt(Graphics g,string text,Color color){
        var screen=Screen.FromPoint(PointToScreen(mouse)).Bounds;
        using(var f=new Font("Consolas",10)){
        int width=(int)Math.Ceiling(g.MeasureString(text,f).Width)+52;
        int x=mouse.X+16,y=mouse.Y+18;
        if(x+width>screen.Right-Left)x=mouse.X-width-12;
        if(y+40>screen.Bottom-Top)y=mouse.Y-48;
        g.FillRectangle(Brushes.Black,x,y,width,36);
        using(var b=new SolidBrush(color))g.FillRectangle(b,x+6,y+6,24,24);
        g.DrawString(text,f,Brushes.White,x+37,y+9);
        }
    }
    protected override void OnPaint(PaintEventArgs e){
        var g=e.Graphics;
        g.DrawImageUnscaled(desktop,0,0);
        using(var pen=new Pen(accent,2)){
            if(tool==2){
                var c=desktop.GetPixel(mouse.X,mouse.Y);
                LabelAt(g,Code(c),c);return;
            }
            if(tool==4||Selected!=null){
                g.SetClip(selection,CombineMode.Exclude);
                using(var shade=new SolidBrush(Color.FromArgb(165,Color.Black)))g.FillRectangle(shade,ClientRectangle);
                g.ResetClip();
            }
            bool automatic=tool==3&&mode>=1&&mode<=3;
            var r=automatic?Measure():selection;
            if(automatic){
                if(mode!=3)g.DrawLine(pen,r.Left,mouse.Y,r.Right,mouse.Y);
                if(mode!=2)g.DrawLine(pen,mouse.X,r.Top,mouse.X,r.Bottom);
            }else if(tool==3&&mode>=4){
                if(r.Width>0&&r.Height>0){g.SmoothingMode=SmoothingMode.AntiAlias;g.DrawEllipse(pen,r);}
            }else g.DrawRectangle(pen,r);
            if((tool==4||tool==12)&&bar!=null){g.SetClip(selection);DrawMarks(g);g.ResetClip();}
            else LabelAt(g,Measurement(r),accent);
        }
    }
}
}
