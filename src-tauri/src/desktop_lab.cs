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
    readonly Dictionary<string,Form> panels=new Dictionary<string,Form>();
    readonly List<string> history=new List<string>();
    static readonly string[] ids={"bar","island","home","start","switch","quick","monitor","usage","media","clipboard","preview","screens","theme","notifications"};
    static readonly string[] titles={"Floating Taskbar","Dynamic Island","Home Panel","Start Menu","Window Switcher","Quick Settings","System Monitor","AI Usage","Media Controller","Clipboard","App Preview","Multi Monitor","Theme","Notification Center"};
    Color bg,fg,accent,tile;
    int accentIndex;
    static readonly int[] accents={0xd6e6ec,0x60e1d2,0x93caff,0xcdb0ff,0xffa4c3,0xffca76,0x99de91,0xffad76,0xff9393,0xa9b4ff};
    int screen,lang;
    bool top;
    static bool smoke,standalone;
    double shortLimit,weekLimit;
    string T(string vi,string en,string zh,string ja){return new[]{vi,en,zh,ja}[lang];}
    string NameOf(string id){return titles[Array.IndexOf(ids,id)];}
    [STAThread] static void Main(string[] args){
        SetProcessDpiAwarenessContext(new IntPtr(-4));
        if(args.Length>0&&args[0]=="--restore-bar"){Watch(args);return;}
        if(args.Length==1 && args[0]=="--check"){
            if(ids.Length!=titles.Length||ids.Distinct().Count()!=14||CountHint("2")!=2||BadgeText(CountHint("99+ notifications"))!="99+"||
                CountHint("1 running window")!=0||Unread("(42) Chat","App",new Dictionary<string,int>())!=42)Environment.Exit(1);
            if(!new Desk(true).CheckGlass())Environment.Exit(1);
            Console.WriteLine("PASS 14 Desktop modules");return;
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
        dispatch.CreateControl();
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
    static readonly string[] marks={"\uE7F4","\uE916","\uE80F","\uE80A","\uE8B1","\uE713","\uE9D9","\uE945","\uE8D6","\uE77F","\uE8B9","\uE7F8","\uE790","\uEA8F"};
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
        public string Mark;
        public Color Tint;
        public Image App;
        bool hot;
        public Tile(){DoubleBuffered=true;}
        protected override void OnMouseEnter(EventArgs e){hot=true;Invalidate();base.OnMouseEnter(e);}
        protected override void OnMouseLeave(EventArgs e){hot=false;Invalidate();base.OnMouseLeave(e);}
        protected override void Dispose(bool disposing){if(disposing&&App!=null){App.Dispose();App=null;}base.Dispose(disposing);}
        protected override void OnPaint(PaintEventArgs e){
            var g=e.Graphics;
            g.Clear(Parent.BackColor);
            bool compact=Width<=52;
            var r=new Rectangle(1,1,Width-3,Height-3);
            if(!compact||hot||Focused||Selected){
                Color fill=Selected?Tint:BackColor;
                if(Selected)Surface(g,r,16,Color.White,Rgb(0xdbdfe1));
                else Surface(g,r,compact?16:15,ControlPaint.Light(fill,hot?.23f:.07f),fill);
            }
            var ink=Selected?Rgb(0x252b30):ForeColor;
            var format=TextFormatFlags.VerticalCenter|TextFormatFlags.SingleLine|TextFormatFlags.NoPrefix|TextFormatFlags.EndEllipsis;
            if(Swatch>=0){
                using(var brush=new SolidBrush(Rgb(accents[Swatch])))g.FillEllipse(brush,7,Height/2-5,10,10);
                TextRenderer.DrawText(g,Text,Font,new Rectangle(18,0,Width-18,Height),ink,format);
            }else if(App!=null){
                int size=hot?30:23;
                g.DrawImage(App,(Width-size)/2,(Height-size)/2,size,size);
                if(Selected)using(var brush=new SolidBrush(ink))g.FillEllipse(brush,Width/2-2,Height-6,4,4);
            }else if(!String.IsNullOrEmpty(Mark)){
                using(var font=new Font("Segoe MDL2 Assets",hot?15:12))
                    TextRenderer.DrawText(g,Mark,font,new Rectangle(0,0,compact?Width:42,Height),Selected?ink:Tint,format|TextFormatFlags.HorizontalCenter);
                if(!compact)TextRenderer.DrawText(g,Text,Font,new Rectangle(42,0,Width-48,Height),ink,format);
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
    void Style(Control c){
        c.BackColor=c is Tile||c is NumericUpDown||c is ListBox||c is TextBox?tile:bg;
        c.ForeColor=fg;
        if(c is Tile)((Tile)c).Tint=accent;
        if(!(c is NumericUpDown))foreach(Control child in c.Controls)Style(child);
        c.Invalidate();
    }
    Control Meter(int amount){
        var line=new Panel{Width=380,Height=12,Margin=new Padding(5,0,0,14)};
        line.Paint+=(o,e)=>{
            Surface(e.Graphics,new Rectangle(0,1,378,9),5,tile,tile);
            if(amount>0)Surface(e.Graphics,new Rectangle(0,1,Math.Max(3,378*Math.Min(100,amount)/100),9),5,accent,ControlPaint.Light(accent));
        };
        return line;
    }
    void Banner(Control host){
        var hero=new Panel{Width=458,Height=86,Margin=new Padding(3,0,3,12)};
        hero.Paint+=(o,e)=>{
            var g=e.Graphics;
            var r=new Rectangle(0,0,456,84);
            Surface(g,r,20,Rgb(0x151c22),Rgb(0x38525f));
            using(var clip=Round(r,20)){
                g.SetClip(clip);
                using(var paint=new LinearGradientBrush(new Rectangle(80,34,430,91),Rgb(0x9fbbcb),Rgb(0x36515d),90f))g.FillEllipse(paint,94,47,460,120);
                using(var paint=new LinearGradientBrush(new Rectangle(190,0,340,65),Rgb(0x7e9fae),Rgb(0x25353d),90f))g.FillEllipse(paint,194,-100,340,155);
                Bloom(g,new RectangleF(18,-40,310,120),Color.FromArgb(110,162,184,190));
                g.ResetClip();
            }
            using(var title=new Font("Segoe UI",19,FontStyle.Bold))g.DrawString("Desktop",title,Brushes.White,18,10);
            g.DrawString("WorkSpace   /   Preview",hero.Font,Brushes.WhiteSmoke,22,50);
            ClearGlass(g,new Rectangle(271,21,161,42),false,true,1);
            using(var font=new Font("Segoe MDL2 Assets",13))
                for(int i=0;i<4;i++)g.DrawString(marks[new[]{2,6,8,5}[i]],font,Brushes.White,285+i*37,33);
        };
        host.Controls.Add(hero);
    }
    [DllImport("user32.dll",EntryPoint="SendMessageTimeoutW")]static extern IntPtr ReadIcon(IntPtr h,int m,IntPtr w,IntPtr l,uint flags,uint timeout,out IntPtr result);
    [DllImport("user32.dll",EntryPoint="GetClassLongPtrW")]static extern IntPtr ClassIcon(IntPtr h,int key);
    [DllImport("user32.dll")]static extern IntPtr GetForegroundWindow();
    static Image WindowIcon(IntPtr h){
        IntPtr icon;
        if(ReadIcon(h,127,new IntPtr(1),IntPtr.Zero,2,30,out icon)==IntPtr.Zero||icon==IntPtr.Zero)icon=ClassIcon(h,-14);
        if(icon!=IntPtr.Zero)try{using(var borrowed=Icon.FromHandle(icon))return borrowed.ToBitmap();}catch(ArgumentException){}
        return SystemIcons.Application.ToBitmap();
    }
    void LaunchPreview(){
        screen=-1;shortLimit=75;weekLimit=40;
        Palette(false);
        var f=new Utility{Text="WorkSpace   /   Desktop Preview",ShowInTaskbar=false,BackColor=bg,ForeColor=fg,StartPosition=FormStartPosition.CenterScreen,ClientSize=new Size(502,Math.Min(752,Screen.PrimaryScreen.WorkingArea.Height-50)),MinimumSize=new Size(510,570),Font=SystemFonts.MessageBoxFont};
        f.Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        if(!smoke){
            var tray=new NotifyIcon{Icon=f.Icon,Text="WorkSpace · Desktop Preview",Visible=true};
            var menu=new ContextMenuStrip();
            Action restore=()=>{f.Show();f.WindowState=FormWindowState.Normal;f.Activate();};
            menu.Items.Add("Desktop Preview",null,(o,e)=>restore());
            menu.Items.Add("Floating Taskbar",null,(o,e)=>{if(panels.ContainsKey("bar"))panels["bar"].Close();else Open("bar");});
            menu.Items.Add("Thoát Desktop Preview",null,(o,e)=>f.Close());
            tray.ContextMenuStrip=menu;
            tray.MouseClick+=(o,e)=>{if(e.Button==MouseButtons.Left)restore();};
            f.Resize+=(o,e)=>{if(f.WindowState==FormWindowState.Minimized)f.Hide();};
            f.FormClosed+=(o,e)=>{tray.Visible=false;tray.Dispose();menu.Dispose();};
        }
        var p=new FlowLayoutPanel{Dock=DockStyle.Fill,Padding=new Padding(16),AutoScroll=true};
        f.Controls.Add(p);
        Banner(p);
        var chips=new Dictionary<string,Button>();
        foreach(string id in ids){
            string key=id;
            var b=Btn(NameOf(id),()=>{if(panels.ContainsKey(key))panels[key].Close();else Open(key);},226);
            b.Height=40;chips[key]=b;p.Controls.Add(b);
        }
        p.Controls.Add(TextLine("AI Usage    ·    Hạn mức mẫu còn lại",450));
        var five=new NumericUpDown{Value=75,Width=82};
        var seven=new NumericUpDown{Value=40,Width=82};
        p.Controls.Add(TextLine("5 h   %",60,24));p.Controls.Add(five);
        p.Controls.Add(TextLine("7 d   %",60,24));p.Controls.Add(seven);
        p.SetFlowBreak(seven,true);
        var light=new CheckBox{Text="Giao diện sáng",Width=164};
        var edge=new CheckBox{Text="Thanh nổi phía trên",Width=206};
        p.Controls.Add(light);p.Controls.Add(edge);p.SetFlowBreak(edge,true);
        var colors=new List<Tile>();
        string[] colorNames={"Theo theme","Ngọc lam","Xanh dương","Tím","Hồng","Hổ phách","Xanh lá","Cam","Đỏ","Chàm"};
        for(int n=0;n<accents.Length;n++){
            int index=n;
            var choice=(Tile)Btn(colorNames[n],()=>{
                ChooseColor(index,light.Checked);
                foreach(var swatch in colors){swatch.Selected=swatch.Swatch==index;swatch.Invalidate();}
                p.Controls[0].Invalidate();
            },90);
            choice.Margin=new Padding(1);choice.Height=32;choice.Swatch=n;choice.Selected=n==0;
            colors.Add(choice);p.Controls.Add(choice);if(n%5==4)p.SetFlowBreak(choice,true);
        }
        var replace=new CheckBox{Text="Thay thanh tác vụ Windows   ·   Ctrl+Alt+F10 để khôi phục",Width=450,Height=28};
        p.Controls.Add(replace);p.SetFlowBreak(replace,true);
        p.Controls.Add(Btn("Áp dụng",()=>{
            replaceBar=replace.Checked;
            Palette(light.Checked);top=edge.Checked;
            shortLimit=(double)five.Value;weekLimit=(double)seven.Value;
            Style(f);Chrome(f);Reopen();
            if(replaceBar&&!panels.ContainsKey("bar"))Open("bar");
            if(lease!=null)f.Hide();
        },226));
        p.Controls.Add(Btn("Đóng tất cả",()=>{foreach(var win in panels.Values.ToArray())win.Close();},226));
        p.Controls.Add(TextLine("Thu nhỏ xuống khay hệ thống. Đóng cửa sổ này để thoát.",450));
        Every(f,300,()=>{foreach(var kv in chips){
            bool on=panels.ContainsKey(kv.Key);
            var chip=(Tile)kv.Value;
            if(chip.Selected!=on){chip.Selected=on;chip.Invalidate();}
        }});
        if(smoke){
            f.Opacity=0;f.ShowInTaskbar=false;
            Every(f,450,()=>{
                if(Environment.GetEnvironmentVariable("DESKTOP_RENDER_TEST")=="1"){
                    CaptureTest(f,"launcher");
                    Open("bar");
                    Open("home");CaptureTest(panels["home"],"home");
                    Palette(true);Style(f);CaptureTest(f,"light");
                }
                f.Close();
            });
        }
        Style(f);MainForm=f;f.Show();Chrome(f);
    }
    static Bitmap SampleIcon(int n){
        var icons=new[]{SystemIcons.Application,SystemIcons.Warning,SystemIcons.Information,SystemIcons.Error,SystemIcons.Question};
        return icons[(n-1)%icons.Length].ToBitmap();
    }
    static void CaptureTest(Form form,string name){
        using(var image=new Bitmap(form.Width,form.Height)){
            form.DrawToBitmap(image,new Rectangle(Point.Empty,form.Size));
            image.Save(Path.Combine(Application.StartupPath,"desktop-test-"+name+".png"),System.Drawing.Imaging.ImageFormat.Png);
        }
    }
    void Reopen(){
        // Preserve an open clipboard and its in-memory entries.
        if(panels.ContainsKey("clipboard")){Style(panels["clipboard"]);Chrome(panels["clipboard"]);}
        var open=panels.Keys.Where(key=>key!="clipboard").ToArray();
        foreach(string key in open)panels[key].Close();
        foreach(string key in open)Open(key);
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
    void Receive(string packet){
        try{
            var input=json.Deserialize<Dictionary<string,object>>(packet);
            var c=(Dictionary<string,object>)input["config"];
            string action=(string)input["action"];
            if(action!="status"){
                screen=Convert.ToInt32(Get(c,"screen",0));
                lang=Math.Max(0,Array.IndexOf(new[]{"vi","en","zh","ja"},Get(c,"lang","en").ToString()));
                bool light=Get(c,"theme","dark").ToString()=="light";
                accentIndex=Convert.ToInt32(Get(c,"accent",0));
                top=Get(c,"edge","bottom").ToString()=="top";
                replaceBar=Get(c,"replaceBar",false) is bool&&(bool)Get(c,"replaceBar",false);
                Palette(light);
                shortLimit=Convert.ToDouble(Get(c,"five",0));weekLimit=Convert.ToDouble(Get(c,"week",0));
                if(action=="apply"){
                    Reopen();
                    if(replaceBar&&!panels.ContainsKey("bar"))Open("bar");
                }else if(ids.Contains(action)){
                    if(panels.ContainsKey(action))panels[action].Close();else Open(action);
                }
            }
            Console.WriteLine(json.Serialize(new {active=panels.Keys.ToArray(),screens=Screen.AllScreens.Select(s=>s.DeviceName+"   "+s.Bounds.Width+" × "+s.Bounds.Height).ToArray()}));
        }catch(Exception e){Console.WriteLine(json.Serialize(new{error=e.GetType().Name}));}
    }
    static Color Rgb(int n){return Color.FromArgb(255,(n>>16)&255,(n>>8)&255,n&255);}
    Button Btn(string text,Action action,int width=106){
        int mark=Array.IndexOf(titles,text);
        var b=new Tile{Tint=accent,Mark=mark>=0?marks[mark]:null,Text=text,BackColor=tile,ForeColor=fg,FlatStyle=FlatStyle.Flat,Width=width,Height=34,Cursor=Cursors.Hand,AutoEllipsis=true,UseMnemonic=false,Margin=new Padding(3)};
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
    void Event(string msg){
        history.Insert(0,DateTime.Now.ToString("HH:mm:ss")+"    "+msg);
        if(history.Count>50)history.RemoveAt(50);
    }
    void Open(string id){
        Form existing;
        if(panels.TryGetValue(id,out existing)){existing.Activate();return;}
        int index=Array.IndexOf(ids,id);if(index<0)return;
        bool bar=id=="bar",island=id=="island",floating=bar||island;
        var monitors=Screen.AllScreens;
        var area=(screen>=0&&screen<monitors.Length?monitors[screen]:Screen.PrimaryScreen).WorkingArea;
        if(bar&&replaceBar&&!smoke)area=(screen>=0&&screen<monitors.Length?monitors[screen]:Screen.PrimaryScreen).Bounds;
        int w=Math.Min(area.Width,bar?760:island?316:444),h=Math.Min(area.Height,floating?54:id=="preview"?516:392);
        var f=new Utility{Passive=floating,Layer=floating,Text="WorkSpace · "+NameOf(id),BackColor=bg,ForeColor=fg,TopMost=!smoke,StartPosition=FormStartPosition.Manual,FormBorderStyle=floating?FormBorderStyle.None:FormBorderStyle.FixedSingle,MaximizeBox=false,MinimizeBox=false,ShowInTaskbar=false,KeyPreview=true,AutoScaleMode=AutoScaleMode.None,Font=SystemFonts.MessageBoxFont,ClientSize=new Size(w,h)};
        var logo=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        f.Icon=logo;f.Disposed+=(o,e)=>logo.Dispose();
        f.Location=new Point(area.Left+(area.Width-f.Width)/2,bar&&!top?area.Bottom-f.Height-8:floating?area.Top+8+(island&&top?60:0):area.Top+Math.Max(0,(area.Height-f.Height)/2));
        if(!floating&&panels.ContainsKey("bar")){
            int y=top?area.Top+76:area.Bottom-f.Height-76;
            f.Top=Math.Max(area.Top,Math.Min(area.Bottom-f.Height,y));
        }
        var body=new FlowLayoutPanel{Dock=DockStyle.Fill,Padding=new Padding(floating?6:14),AutoScroll=!floating,WrapContents=!floating};
        if(smoke){if(!floating)f.Opacity=0;f.Location=new Point(-30000,-30000);}
        if(!floating)f.Controls.Add(body);else body.Dispose();
        f.KeyDown+=(o,e)=>{if(e.KeyCode==Keys.Escape)f.Close();};
        f.FormClosed+=(o,e)=>{
            panels.Remove(id);Event("−  "+NameOf(id));
            if(!standalone&&!smoke&&panels.Count==0){
                var idle=new Timer{Interval=15000};
                idle.Tick+=(sender,ev)=>{idle.Dispose();if(panels.Count==0)ExitThread();};
                idle.Start();
            }
        };
        try{
            if(floating)Dock(f,island,area);else Populate(f,body,id,w);
            if(!floating&&id!="preview"){
                int goal=body.GetPreferredSize(new Size(w,0)).Height+10;
                f.ClientSize=new Size(w,Math.Min(h,Math.Max(170,goal)));
                if(panels.ContainsKey("bar")&&!top)f.Top=Math.Max(area.Top,area.Bottom-f.Height-76);
            }
            panels.Add(id,f);Event("+  "+NameOf(id));f.Show();if(!floating)Chrome(f);
            if(bar)TakeBar(f);
            if(smoke&&(GetWindowLong(f.Handle,-20)&0x08040080)!=(floating?0x08000080:0x80))
                throw new InvalidOperationException("Unexpected utility window style");
        }catch{if(bar)ReleaseBar();panels.Remove(id);f.Dispose();throw;}
    }
    void Populate(Form f,FlowLayoutPanel p,string id,int w){

        var title=TextLine(NameOf(id));title.ForeColor=accent;var font=new Font("Segoe UI",14,FontStyle.Bold);title.Font=font;f.Disposed+=(o,e)=>font.Dispose();p.Controls.Add(title);
        if(id=="home"){
            var clock=TextLine("");p.Controls.Add(clock);
            Action tick=()=>clock.Text=DateTime.Now.ToString("dddd, dd MMMM   ·   HH:mm:ss");tick();Every(f,1000,tick);
            foreach(string key in new[]{"start","switch","monitor","media","notifications","quick","usage","clipboard","preview","screens"}){
                string dest=key;p.Controls.Add(Btn(NameOf(key),()=>Open(dest),191));
            }
        }else if(id=="start"||id=="switch"||id=="preview")Picker(f,p,id);
        else if(id=="quick"||id=="media"){
            if(id=="quick"){
                string[] links={"network-wifi","bluetooth","display","sound","powersleep","notifications"};
                string[] labels={"Wi-Fi","Bluetooth",T("Màn hình","Display","显示","ディスプレイ"),T("Âm thanh","Sound","声音","サウンド"),T("Nguồn","Power","电源","電源"),T("Thông báo","Notifications","通知","通知")};
                for(int j=0;j<links.Length;j++){
                    string uri="ms-settings:"+links[j];
                    p.Controls.Add(Btn(labels[j]+"  ↗",()=>Process.Start(uri),190));
                }
            }else{
                p.Controls.Add(TextLine(T("Điều khiển trình phát đang hoạt động","Control the active player","控制当前播放器","再生中のアプリを操作")));
                Media(p,"|◀",12);Media(p,"▶ / II",14);Media(p,"▶|",11);
            }
            Media(p,T("Tắt tiếng","Mute","静音","ミュート"),8);Media(p,"−",9);Media(p,"+",10);
        }else if(id=="monitor"){
            Label cpu=TextLine("CPU"),ram=TextLine("RAM");
            p.Controls.Add(cpu);p.Controls.Add(ram);
            long idle=0,kernel=0,user=0;
            Action sample=()=>{
                long i,k,u;
                if(GetSystemTimes(out i,out k,out u)){
                    long total=k-kernel+u-user;
                    if(kernel!=0&&total>0)cpu.Text="CPU     "+Math.Min(100,Math.Max(0,100.0*(total-i+idle)/total)).ToString("0.0")+" %";
                    idle=i;kernel=k;user=u;
                }
                var mem=new Memory{length=64};
                if(GlobalMemoryStatusEx(ref mem))ram.Text=String.Format("RAM     {0:0.0} / {1:0.0} GiB     ·     {2}%",(mem.total-mem.free)/1073741824.0,mem.total/1073741824.0,mem.load);
            };
            sample();Every(f,1500,sample);
            foreach(var drive in DriveInfo.GetDrives().Where(d=>d.DriveType==DriveType.Fixed)){
                try{if(drive.IsReady)p.Controls.Add(TextLine(String.Format("{0}    {1:0.0} / {2:0.0} GiB",drive.Name,(drive.TotalSize-drive.TotalFreeSpace)/1073741824.0,drive.TotalSize/1073741824.0)));}catch(IOException){}
            }
        }else if(id=="usage"){
            p.Controls.Add(TextLine(T("Hạn mức còn lại · nhập tay trong Desktop","Remaining · set manually in Desktop","剩余额度 · 手动输入","残り枠 · 手動入力")));
            foreach(double value in new[]{shortLimit,weekLimit}){
                p.Controls.Add(TextLine((p.Controls.Count==2?"5 h":"7 d")+"    "+value+" %"));
                p.Controls.Add(Meter((int)value));
            }
        }else if(id=="clipboard"){
            var list=new ListBox{Width=382,Height=180,BackColor=tile,ForeColor=fg,BorderStyle=BorderStyle.None};
            p.Controls.Add(TextLine(T("Chỉ lưu văn bản khi bấm thêm. Đóng để xóa.","Capture text manually. Close to clear.","手动添加文本，关闭后清空。","手動で追加。閉じると消去。")));
            p.Controls.Add(Btn(T("Thêm","Capture","添加","追加"),()=>{
                string s=Clipboard.GetText();
                if(s.Length>32768){MessageBox.Show("32 KiB max");return;}
                if(s.Length>0){list.Items.Remove(s);list.Items.Insert(0,s);if(list.Items.Count>20)list.Items.RemoveAt(20);list.SelectedIndex=0;}
            }));
            p.Controls.Add(Btn(T("Sao chép","Copy","复制","コピー"),()=>{if(list.SelectedItem!=null)Clipboard.SetText(list.SelectedItem.ToString());}));
            p.Controls.Add(Btn(T("Xóa hết","Clear","清空","クリア"),list.Items.Clear));
            p.Controls.Add(list);
        }else if(id=="screens"){
            foreach(var s in Screen.AllScreens){
                var m=s;p.Controls.Add(Btn(m.DeviceName+"   "+m.Bounds.Size+(m.Primary?"   ★":""),()=>{
                    foreach(var win in panels.Values.ToArray()){
                        var a=m.WorkingArea;var old=Screen.FromControl(win).WorkingArea;
                        win.Location=new Point(a.Left+Math.Max(0,Math.Min(a.Width-win.Width,win.Left-old.Left)),a.Top+Math.Max(0,Math.Min(a.Height-win.Height,win.Top-old.Top)));
                    }
                },380));
            }
        }else if(id=="theme"){
            p.Controls.Add(TextLine(T("Đổi chủ đề tại Desktop trong WorkSpace","Choose a theme in WorkSpace Desktop","在 Desktop 中选择主题","Desktop でテーマを変更")));
            foreach(Color color in new[]{accent,tile,fg})p.Controls.Add(new Panel{Width=122,Height=96,BackColor=color});
        }else if(id=="notifications"){
            var list=new ListBox{Width=390,Height=218,BackColor=tile,ForeColor=fg,BorderStyle=BorderStyle.None};
            p.Controls.Add(Btn(T("Xóa hết","Clear","清空","クリア"),history.Clear));
            p.Controls.Add(list);
            Action update=()=>{list.BeginUpdate();list.Items.Clear();list.Items.AddRange(history.ToArray());list.EndUpdate();};
            update();Every(f,1200,update);
        }
    }
    void Media(FlowLayoutPanel p,string text,int code){
        p.Controls.Add(Btn(text,()=>SendMessageTimeout(p.Handle,0x319,p.Handle,new IntPtr(code<<16),2,800,IntPtr.Zero),124));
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
    void Picker(Form f,FlowLayoutPanel p,string id){
        bool start=id=="start",preview=id=="preview";
        var input=new TextBox{Width=384,BackColor=tile,ForeColor=fg,BorderStyle=BorderStyle.FixedSingle};
        var list=new ListBox{Width=384,Height=preview?120:230,BackColor=tile,ForeColor=fg,BorderStyle=BorderStyle.None};
        var box=new Panel{Width=384,Height=196,BackColor=tile};
        p.Controls.Add(input);p.Controls.Add(list);if(preview)p.Controls.Add(box);
        var items=new List<KeyValuePair<string,Action>>();
        var handles=new Dictionary<string,IntPtr>();
        IntPtr thumbnail=IntPtr.Zero;
        Action drop=()=>{if(thumbnail!=IntPtr.Zero)DwmUnregisterThumbnail(thumbnail);thumbnail=IntPtr.Zero;};
        f.FormClosed+=(o,e)=>drop();
        Action show=()=>{
            drop();
            IntPtr source;
            if(!preview||list.SelectedItem==null||!handles.TryGetValue((string)list.SelectedItem,out source)||DwmRegisterThumbnail(f.Handle,source,out thumbnail)!=0)return;
            var rect=f.RectangleToClient(box.RectangleToScreen(box.ClientRectangle));
            var d=new Thumb{flags=1|4|8,left=rect.Left,top=rect.Top,right=rect.Right,bottom=rect.Bottom,visible=true,opacity=255};
            DwmUpdateThumbnailProperties(thumbnail,ref d);
        };
        Action filter=()=>{
            list.BeginUpdate();list.Items.Clear();
            foreach(var item in items.Where(x=>x.Key.IndexOf(input.Text,StringComparison.CurrentCultureIgnoreCase)>=0))list.Items.Add(item.Key);
            list.EndUpdate();if(list.Items.Count>0)list.SelectedIndex=0;else drop();
        };
        Action select=()=>{
            if(list.SelectedItem==null)return;
            var action=items.First(x=>x.Key==(string)list.SelectedItem).Value;
            try{f.Close();action();}catch(Exception ex){MessageBox.Show(ex.Message,"Desktop");}
        };
        list.SelectedIndexChanged+=(o,e)=>show();
        list.DoubleClick+=(o,e)=>select();
        input.TextChanged+=(o,e)=>filter();
        input.KeyDown+=(o,e)=>{
            if(e.KeyCode==Keys.Down||e.KeyCode==Keys.Up){
                list.SelectedIndex=Math.Min(list.Items.Count-1,Math.Max(0,list.SelectedIndex+(e.KeyCode==Keys.Down?1:-1)));
                e.SuppressKeyPress=true;
            }
        };
        var go=Btn(T("Mở","Open","打开","開く"),select);p.Controls.Add(go);f.AcceptButton=go;
        Action load=()=>{
            items.Clear();handles.Clear();
            if(start){
                foreach(var file in Shortcuts().OrderBy(x=>Path.GetFileName(x))){
                    var path=file;
                    var name=Path.GetFileNameWithoutExtension(file);
                    if(!items.Any(x=>x.Key==name))items.Add(new KeyValuePair<string,Action>(name,()=>Process.Start(path)));
                }
            }else foreach(var item in Windows()){
                IntPtr h=item.Key;
                string key=item.Value+"   ·   "+h.ToInt64().ToString("X");
                handles[key]=h;
                items.Add(new KeyValuePair<string,Action>(key,()=>FocusWindow(h)));
            }
            filter();
        };
        p.Controls.Add(Btn("↻",load,44));
        f.Shown+=(o,e)=>{load();if(!smoke)input.Focus();};
    }
    static List<KeyValuePair<IntPtr,string>> Windows(){
        var result=new List<KeyValuePair<IntPtr,string>>();
        if(smoke)return result;
        uint own;using(var current=Process.GetCurrentProcess())own=(uint)current.Id;
        EnumWindows(delegate(IntPtr h,IntPtr param){
            uint pid;GetWindowThreadProcessId(h,out pid);
            int cloaked;
            if(pid!=own&&IsWindowVisible(h)&&GetWindow(h,4)==IntPtr.Zero&&(GetWindowLong(h,-20)&128)==0&&
                (DwmGetWindowAttribute(h,14,out cloaked,4)!=0||cloaked==0)){
                var name=new StringBuilder(320);
                if(GetWindowText(h,name,name.Capacity)>0&&name.ToString()!="Program Manager")
                    result.Add(new KeyValuePair<IntPtr,string>(h,name.ToString()));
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
