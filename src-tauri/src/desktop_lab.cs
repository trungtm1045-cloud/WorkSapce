using System;
using System.IO;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;
using System.Linq;
using System.Text;
using System.Diagnostics;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Web.Script.Serialization;

partial class Desk : ApplicationContext {
    readonly JavaScriptSerializer json=new JavaScriptSerializer();
    readonly Control dispatch=new Control();
    Color bg,fg,accent,tile;
    int accentIndex;
    static readonly int[] accents={0xd6e6ec,0x60e1d2,0x93caff,0xcdb0ff,0xffa4c3,0xffca76,0x99de91,0xffad76,0xff9393,0xa9b4ff};
    int lang;
    static bool smoke,standalone;
    string T(string vi,string en,string zh,string ja){return new[]{vi,en,zh,ja}[lang];}
    [STAThread] static void Main(string[] args){
        SetProcessDpiAwarenessContext(new IntPtr(-4));
        if(args.Length>0&&args[0]=="--restore-bar"){Watch(args);return;}
        if(args.Length==1 && args[0]=="--check"){
            if(!LayoutCheck()||!CheckWifiRows())Environment.Exit(5);
            if(Capacity(1000,42,true,14)!=9||Capacity(1000,42,false,14)<14||Capacity(200,42,false,10)!=2)Environment.Exit(1);
            var recent=new List<string>();for(int n=0;n<15;n++)Recent(recent,n.ToString());Recent(recent,"8");if(recent.Count!=10||recent[0]!="8"||recent.Distinct().Count()!=10)Environment.Exit(1);
            if(!new Desk(true).CheckGlass())Environment.Exit(1);
            Console.WriteLine("PASS Desktop dock");return;
        }
        Application.EnableVisualStyles();
        smoke=args.Length==1 && args[0]=="--smoke";
        standalone=args.Length==0||args[0]=="--preview-test";
        if(standalone&&args.Length>0)smoke=true;
        if(!standalone){
            var utf8=new UTF8Encoding(false);
            Console.SetOut(new StreamWriter(Console.OpenStandardOutput(),utf8){AutoFlush=true});
            Console.SetIn(new StreamReader(Console.OpenStandardInput(),utf8));
        }
        var desk=new Desk();
        try{Application.Run(desk);}finally{desk.ReleaseBar();}
    }
    Desk(bool drawingOnly=false){
        if(drawingOnly)return;
        dispatch.CreateControl();Load();accentIndex=opt.accent;Palette(opt.light);
        if(standalone){LaunchPreview();return;}
        var reader=new System.Threading.Thread(delegate(){
            try{
                string line;
                while((line=Console.ReadLine())!=null){
                    string packet=line;
                    dispatch.Invoke(new Action(()=>Receive(packet)));
                }
            }catch(InvalidOperationException){}finally{try{dispatch.BeginInvoke(new Action(ExitThread));}catch(InvalidOperationException){}}
        });
        reader.IsBackground=true;reader.Start();
    }
    // Hand-painted surfaces keep the standalone preview independent of WebView.
    static GraphicsPath Round(Rectangle r,int radius){
        var path=new GraphicsPath();
        int d=Math.Min(radius*2,Math.Min(r.Width,r.Height));
        path.AddArc(r.X,r.Y,d,d,180,90);path.AddArc(r.Right-d,r.Y,d,d,270,90);
        path.AddArc(r.Right-d,r.Bottom-d,d,d,0,90);path.AddArc(r.X,r.Bottom-d,d,d,90,90);
        path.CloseFigure();return path;
    }
    static void Surface(Graphics g,Rectangle r,int radius,Color a,Color b){
        g.SmoothingMode=SmoothingMode.AntiAlias;
        using(var path=Round(r,radius))
        using(var fill=new LinearGradientBrush(r,a,b,80f))
        using(var pen=new Pen(Color.FromArgb(39,Color.White))){
            g.FillPath(fill,path);g.DrawPath(pen,path);
        }
    }
    class Tile : Button {
        public bool Selected;
        public int Swatch=-1;
        public Color Chip=Color.Empty;
        public Color Tint;
        public Image App;
        bool hot;
        public Tile(){DoubleBuffered=true;}
        protected override void OnMouseEnter(EventArgs e){hot=true;Invalidate();base.OnMouseEnter(e);}
        protected override void OnMouseLeave(EventArgs e){hot=false;Invalidate();base.OnMouseLeave(e);}
        protected override void Dispose(bool disposing){if(disposing&&App!=null){App.Dispose();App=null;}base.Dispose(disposing);}
        protected override void OnPaint(PaintEventArgs e){
            var g=e.Graphics;
            if(Parent.BackColor.A==255)g.Clear(Parent.BackColor);
            else{
                var state=g.Save();
                g.TranslateTransform(-Left,-Top);
                using(var args=new PaintEventArgs(g,Bounds))InvokePaintBackground(Parent,args);
                g.Restore(state);
            }
            bool compact=Width<=52;
            var r=new Rectangle(1,1,Width-3,Height-3);
            if(Swatch>=0){
                g.SmoothingMode=SmoothingMode.AntiAlias;
                var color=Rgb(accents[Swatch]);
                int side=Math.Min(Math.Min(Width,Height)-10,hot?24:22);
                var dot=new Rectangle((Width-side)/2,(Height-side)/2,side,side);
                using(var brush=new SolidBrush(color))g.FillEllipse(brush,dot);
                if(Selected||Focused||hot)
                    using(var ring=new Pen(Color.FromArgb(Selected?238:125,color),Selected?2:1))
                        g.DrawEllipse(ring,Rectangle.Inflate(dot,3,3));
                if(Selected)using(var tick=new Pen(Rgb(0x162331),2.1f){StartCap=LineCap.Round,EndCap=LineCap.Round,LineJoin=LineJoin.Round}){
                    int x=Width/2,y=Height/2;
                    g.DrawLines(tick,new[]{new Point(x-5,y),new Point(x-1,y+4),new Point(x+5,y-4)});
                }
                return;
            }
            if((!compact&&App==null)||hot||Focused||Selected){
                Color fill=Selected?Tint:BackColor;
                if(Selected)Surface(g,r,16,Mix(Tint,Color.White,25),Tint);
                else Surface(g,r,compact?16:15,ControlPaint.Light(fill,hot?.23f:.07f),fill);
            }
            var ink=Selected?(Tint.GetBrightness()>.55f?Rgb(0x202429):Color.White):ForeColor;
            var format=TextFormatFlags.VerticalCenter|TextFormatFlags.SingleLine|TextFormatFlags.NoPrefix|TextFormatFlags.EndEllipsis;
            if(!Chip.IsEmpty){
                var swatch=new Rectangle(12,Height/2-7,14,14);
                using(var brush=new SolidBrush(Chip))g.FillEllipse(brush,swatch);
                using(var ring=new Pen(Color.FromArgb(137,ink)))g.DrawEllipse(ring,swatch);
                TextRenderer.DrawText(g,Text,Font,new Rectangle(31,0,Width-36,Height),ink,format);
            }else if(App!=null){
                int size=hot?34:30;
                g.DrawImage(App,(Width-size)/2,10,size,size);
                TextRenderer.DrawText(g,Text,Font,new Rectangle(4,Height-32,Width-8,26),ink,format|TextFormatFlags.HorizontalCenter);
                if(Selected)using(var brush=new SolidBrush(ink))g.FillEllipse(brush,Width/2-2,Height-6,4,4);
            }else TextRenderer.DrawText(g,Text,Font,ClientRectangle,ink,format|TextFormatFlags.HorizontalCenter);
            if(Focused&&ShowFocusCues)ControlPaint.DrawFocusRectangle(g,new Rectangle(7,5,Width-14,Height-10),ink,BackColor);
        }
    }
    [DllImport("dwmapi.dll")]static extern int DwmSetWindowAttribute(IntPtr hwnd,int key,ref int value,int size);
    void Chrome(Form f){
        int dark=bg.GetBrightness()<.5?1:0,round=2,color=ColorTranslator.ToWin32(bg);
        DwmSetWindowAttribute(f.Handle,20,ref dark,4);
        DwmSetWindowAttribute(f.Handle,33,ref round,4);
        DwmSetWindowAttribute(f.Handle,35,ref color,4);
    }
    [DllImport("user32.dll",EntryPoint="SendMessageTimeoutW")]static extern IntPtr ReadIcon(IntPtr h,int m,IntPtr w,IntPtr l,uint flags,uint timeout,out IntPtr result);
    [DllImport("user32.dll",EntryPoint="GetClassLongPtrW")]static extern IntPtr ClassIcon(IntPtr h,int key);
    [DllImport("user32.dll")]static extern IntPtr GetForegroundWindow();
    static Image WindowIcon(IntPtr h){
        IntPtr icon;
        // Tauri can publish only ICON_SMALL. Stop messaging an unresponsive window.
        foreach(int kind in new[]{1,2,0}){
            if(ReadIcon(h,127,new IntPtr(kind),IntPtr.Zero,2,30,out icon)==IntPtr.Zero)break;
            if(icon!=IntPtr.Zero)try{using(var borrowed=Icon.FromHandle(icon))return borrowed.ToBitmap();}catch(ArgumentException){}
        }
        foreach(int key in new[]{-14,-34}){
            icon=ClassIcon(h,key);
            if(icon!=IntPtr.Zero)try{using(var borrowed=Icon.FromHandle(icon))return borrowed.ToBitmap();}catch(ArgumentException){}
        }
        try{
            uint pid;GetWindowThreadProcessId(h,out pid);
            using(var process=Process.GetProcessById((int)pid)){
                string file=process.MainModule.FileName;
                if(!file.StartsWith(@"\\"))using(var exe=Icon.ExtractAssociatedIcon(file))if(exe!=null)return exe.ToBitmap();
            }
        }catch(Exception){ /* Window closed or protected process. */ }
        return SystemIcons.Application.ToBitmap();
    }
    static Bitmap SampleIcon(int n){
        var icons=new[]{SystemIcons.Application,SystemIcons.Warning,SystemIcons.Information,SystemIcons.Error,SystemIcons.Question};
        return icons[n<=0?0:(n-1)%icons.Length].ToBitmap();
    }
    void Palette(bool light){
        bg=Rgb(light?0xf5f6f7:0x151719);
        fg=light?Color.FromArgb(24,31,53):Color.WhiteSmoke;
        tile=Rgb(light?0xe6e9ea:0x292c2f);
        ChooseColor(accentIndex,light);
    }
    void ChooseColor(int index,bool light){
        accentIndex=index>=0&&index<accents.Length?index:0;
        accent=Rgb(accentIndex==0&&light?0x215570:accents[accentIndex]);
    }
    object Get(Dictionary<string,object> c,string k,object d){object v;return c.TryGetValue(k,out v)?v:d;}
    static Color Rgb(int n){return Color.FromArgb(255,(n>>16)&255,(n>>8)&255,n&255);}
    Button Btn(string text,Action action,int width=106){

        var b=new Tile{Tint=accent,Text=text,BackColor=tile,ForeColor=fg,FlatStyle=FlatStyle.Flat,Width=width,Height=34,Cursor=Cursors.Hand,AutoEllipsis=true,UseMnemonic=false,Margin=new Padding(3)};
        b.FlatAppearance.BorderSize=0;
        b.Click+=(o,e)=>{try{action();}catch(Exception ex){MessageBox.Show(ex.Message,"Desktop");}};
        return b;
    }
    Label TextLine(string text,int w=388,int h=34){
        return new Label{Text=text,Width=w,Height=h,TextAlign=ContentAlignment.MiddleLeft,ForeColor=fg,AutoEllipsis=true,UseMnemonic=false,Margin=new Padding(4,2,0,2)};
    }
    void Every(Form f,int ms,Action update){
        var timer=new Timer{Interval=ms};
        timer.Tick+=(o,e)=>{if(!f.IsDisposed)update();};
        f.FormClosed+=(o,e)=>timer.Dispose();
        timer.Start();
    }
    static IEnumerable<string> Shortcuts(){
        foreach(var kind in new[]{Environment.SpecialFolder.Programs,Environment.SpecialFolder.CommonPrograms}){
            var dir=Environment.GetFolderPath(kind);
            if(!Directory.Exists(dir))continue;
            var queue=new Queue<string>();queue.Enqueue(dir);
            while(queue.Count>0){
                string[] files;
                try{
                    var d=queue.Dequeue();
                    foreach(string sub in Directory.GetDirectories(d))
                        if((File.GetAttributes(sub)&FileAttributes.ReparsePoint)==0)queue.Enqueue(sub);
                    files=Directory.GetFiles(d,"*.lnk");
                }catch(Exception){continue;}
                foreach(var file in files)yield return file;
            }
        }
    }
    [DllImport("kernel32.dll")]static extern uint GetCurrentProcessId();
    static List<KeyValuePair<IntPtr,string>> Windows(){
        var result=new List<KeyValuePair<IntPtr,string>>();
        if(smoke)return result;
        uint own=GetCurrentProcessId();
        var name=new StringBuilder(320);
        EnumWindows(delegate(IntPtr h,IntPtr param){
            uint pid;GetWindowThreadProcessId(h,out pid);
            int cloaked;
            if(pid!=own&&IsWindowVisible(h)&&GetWindow(h,4)==IntPtr.Zero&&(GetWindowLong(h,-20)&128)==0&&
                (DwmGetWindowAttribute(h,14,out cloaked,4)!=0||cloaked==0)){
                name.Clear();
                if(GetWindowText(h,name,name.Capacity)>0){
                    var label=name.ToString();
                    if(label!="Program Manager")result.Add(new KeyValuePair<IntPtr,string>(h,label));
                }
            }
            return true;
        },IntPtr.Zero);
        return result;
    }
    static void FocusWindow(IntPtr h){if(IsIconic(h))ShowWindowAsync(h,9);SetForegroundWindow(h);}
    [StructLayout(LayoutKind.Sequential)] struct Memory{public uint length,load;public ulong total,free,page,pageFree,virt,virtFree,other;}
    [StructLayout(LayoutKind.Sequential)] struct Thumb{public uint flags;public int left,top,right,bottom,a,b,c,d;public byte opacity;public bool visible,client;}
    delegate bool EnumProc(IntPtr hwnd,IntPtr param);
    [DllImport("user32.dll")]static extern bool SetProcessDpiAwarenessContext(IntPtr c);
    [DllImport("user32.dll")]static extern bool EnumWindows(EnumProc cb,IntPtr l);
    [DllImport("user32.dll")]static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")]static extern IntPtr GetWindow(IntPtr h,uint cmd);
    [DllImport("user32.dll")]static extern int GetWindowLong(IntPtr h,int index);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern int GetWindowText(IntPtr h,StringBuilder s,int n);
    [DllImport("user32.dll")]static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")]static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")]static extern bool ShowWindowAsync(IntPtr h,int cmd);
    [DllImport("user32.dll")]static extern uint GetWindowThreadProcessId(IntPtr h,out uint id);
    [DllImport("user32.dll")]static extern IntPtr SendMessageTimeout(IntPtr h,int m,IntPtr w,IntPtr l,uint flags,uint timeout,IntPtr result);
    [DllImport("kernel32.dll")]static extern bool GetSystemTimes(out long i,out long k,out long u);
    [DllImport("kernel32.dll")]static extern bool GlobalMemoryStatusEx(ref Memory memory);
    [DllImport("dwmapi.dll")]static extern int DwmGetWindowAttribute(IntPtr h,int key,out int val,int size);
    [DllImport("dwmapi.dll")]static extern int DwmRegisterThumbnail(IntPtr dest,IntPtr src,out IntPtr id);
    [DllImport("dwmapi.dll")]static extern int DwmUnregisterThumbnail(IntPtr id);
    [DllImport("dwmapi.dll")]static extern int DwmUpdateThumbnailProperties(IntPtr id,ref Thumb p);
}
