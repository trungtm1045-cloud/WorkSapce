namespace WorkSpace {
using System.IO;
using System.Diagnostics;
public partial class PowerTools {
    // No activation, no cursor hooks. Only sample while highlighting is enabled.
    sealed class Flash:Form {
        protected override bool ShowWithoutActivation {get{return true;}}
        protected override CreateParams CreateParams {
            get{var p=base.CreateParams;p.ExStyle|=0x80000|0x20|0x80|0x8000000;return p;}
        }
        public Flash(Point at,Color color){
            ShowInTaskbar=false;TopMost=true;FormBorderStyle=FormBorderStyle.None;
            StartPosition=FormStartPosition.Manual;Bounds=new Rectangle(at.X-24,at.Y-24,48,48);
            BackColor=color;Opacity=.65;
            using(var path=new GraphicsPath()){path.AddEllipse(0,0,48,48);Region=new Region(path);}
            var fade=new Timer{Interval=30};
            fade.Tick+=delegate{if(Opacity<.09)Close();else Opacity-=.08;};
            FormClosed+=delegate{fade.Dispose();};fade.Start();
        }
    }
    Timer highlight;
    void ToggleHighlight(){
        if(highlight!=null){highlight.Dispose();highlight=null;return;}
        var old=Control.MouseButtons;
        highlight=new Timer{Interval=16};
        highlight.Tick+=delegate{
            var now=Control.MouseButtons;
            if(now!=old&&now!=MouseButtons.None)new Flash(Cursor.Position,now==MouseButtons.Right?Color.DeepSkyBlue:Color.Gold).Show();
            old=now;
        };
        highlight.Start();
    }
    void Curtain(Rectangle area){
        var f=Popup(28,"Screen Curtain",area.Width,area.Height);
        f.FormBorderStyle=FormBorderStyle.None;f.Bounds=area;f.BackColor=Color.Black;
        f.DoubleClick+=delegate{f.Close();};f.Show();f.Activate();
    }
    [StructLayout(LayoutKind.Sequential)]
    struct RmProcess {public uint pid;public System.Runtime.InteropServices.ComTypes.FILETIME start;}
    [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
    struct Owner {
        public RmProcess process;
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=256)]public string name;
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=64)]public string service;
        public uint type,status,session,restart;
    }
    [DllImport("rstrtmgr.dll",CharSet=CharSet.Unicode)]static extern int RmStartSession(out uint session,uint flags,StringBuilder key);
    [DllImport("rstrtmgr.dll",CharSet=CharSet.Unicode)]static extern int RmRegisterResources(uint session,uint count,string[] paths,uint n,IntPtr apps,uint m,IntPtr services);
    [DllImport("rstrtmgr.dll")]static extern int RmGetList(uint session,out uint needed,ref uint count,[Out]Owner[] owners,ref uint reason);
    [DllImport("rstrtmgr.dll")]static extern int RmEndSession(uint session);
    static string Owners(string file){
        uint session,needed,count=0,reason=0;
        int result=RmStartSession(out session,0,new StringBuilder(33));
        if(result!=0)throw new System.ComponentModel.Win32Exception(result);
        try{
            result=RmRegisterResources(session,1,new[]{file},0,IntPtr.Zero,0,IntPtr.Zero);
            if(result!=0)throw new System.ComponentModel.Win32Exception(result);
            Owner[] rows=null;
            for(int i=0;i<4;i++){
                result=RmGetList(session,out needed,ref count,rows,ref reason);
                if(result!=234)break;
                count=needed;rows=new Owner[count];
            }
            if(result!=0)throw new System.ComponentModel.Win32Exception(result);
            return count==0?"":String.Join(Environment.NewLine,rows.Take((int)count).Select(x=>"PID "+x.process.pid+"    "+x.name));
        }finally{RmEndSession(session);}
    }
    async void Locksmith(){
        using(var picker=new OpenFileDialog()){
            if(picker.ShowDialog()!=DialogResult.OK)return;
            var file=picker.FileName;
            try{
                var info=await System.Threading.Tasks.Task.Run(()=>Owners(file));
                MessageBox.Show(file+"\n\n"+(info.Length==0?Tr("Không tìm thấy tiến trình giữ file."):info),"File Locksmith");
            }catch(Exception e){Warn(e);}
        }
    }
}
}
