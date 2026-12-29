using System;
using System.IO;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using System.Collections.Generic;
using System.Linq;
using Windows.UI.Composition;
using System.Numerics;
using System.Windows.Automation;
using System.Text.RegularExpressions;

partial class Desk {
    class Utility : Form {
        public Action<IntPtr,bool> Attention;
        public uint ShellMessage;
        public Action RestoreRequested;
        public bool Passive,NoBitmap,Layer;
        protected override bool ShowWithoutActivation {get{return Passive;}}
        protected override CreateParams CreateParams {
            get {
                var cp=base.CreateParams;
                cp.ExStyle=(cp.ExStyle&~0x40000)|0x80;
                if(Passive)cp.ExStyle|=0x08000000;
                if(NoBitmap)cp.ExStyle|=0x00200000|0x20;
                if(Layer)cp.ExStyle|=0x80000;
                return cp;
            }
        }
        protected override void WndProc(ref Message m){
            if(Attention!=null&&ShellMessage!=0&&m.Msg==ShellMessage){
                int code=m.WParam.ToInt32();
                if(code==0x8006||code==4||code==0x8004)Attention(m.LParam,code==0x8006);
            }
            if(m.Msg==0x312&&m.WParam.ToInt32()==701&&RestoreRequested!=null){RestoreRequested();return;}
            if(Passive&&m.Msg==0x21){m.Result=new IntPtr(3);return;}
            base.WndProc(ref m);
        }
        protected override void OnHandleCreated(EventArgs e){
            base.OnHandleCreated(e);
            int on=1;DwmSetWindowAttribute(Handle,12,ref on,4);
        }
    }
    [ComImport,Guid("29E691FA-4567-4DCA-B319-D0F207EB6807"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface DesktopInterop {void CreateDesktopWindowTarget(IntPtr hwnd,int above,out IntPtr target);}
    [StructLayout(LayoutKind.Sequential)]struct QueueOptions { public int size,thread,apartment; }
    [DllImport("CoreMessaging.dll")]static extern int CreateDispatcherQueueController(QueueOptions options,out IntPtr controller);
    static IntPtr controller;
    static Compositor compositor;
    sealed class Glass : Utility {
        CompositionTarget target;
        SpriteVisual surface;
        CompositionRoundedRectangleGeometry geometry;
        CompositionGeometricClip clip;
        CompositionBackdropBrush brush;
        public Glass(Rectangle bounds){
            Passive=true;NoBitmap=true;ShowInTaskbar=false;FormBorderStyle=FormBorderStyle.None;
            StartPosition=FormStartPosition.Manual;Bounds=bounds;TopMost=!smoke;
        }
        public void Init(){
            if(controller==IntPtr.Zero)
                Marshal.ThrowExceptionForHR(CreateDispatcherQueueController(new QueueOptions{size=12,thread=2,apartment=2},out controller));
            if(compositor==null)compositor=new Compositor();
            int on=1;Marshal.ThrowExceptionForHR(DwmSetWindowAttribute(Handle,17,ref on,4));
            IntPtr ptr;
            ((DesktopInterop)(object)compositor).CreateDesktopWindowTarget(Handle,1,out ptr);
            try{target=(CompositionTarget)Marshal.GetObjectForIUnknown(ptr);}finally{Marshal.Release(ptr);}
            brush=compositor.CreateHostBackdropBrush();
            geometry=compositor.CreateRoundedRectangleGeometry();
            clip=compositor.CreateGeometricClip(geometry);
            surface=compositor.CreateSpriteVisual();
            surface.Brush=brush;surface.Clip=clip;target.Root=surface;
        }
        public void Shape(Rectangle r,int radius=0){
            // Resize a single visual throughout the spring animation.
            int corner=radius>0?radius:r.Height/2;
            using(var edge=Round(Rectangle.Inflate(r,2,2),corner+2))Region=new Region(edge);
            surface.Size=geometry.Size=new Vector2(r.Width,r.Height);
            surface.Offset=new Vector3(r.X,r.Y,0);
            geometry.CornerRadius=new Vector2(corner);
        }
        protected override void Dispose(bool disposing){
            if(disposing&&target!=null){target.Root=null;target.Dispose();target=null;}
            if(disposing&&surface!=null){surface.Dispose();surface=null;}
            if(disposing&&clip!=null){clip.Dispose();clip=null;}
            if(disposing&&geometry!=null){geometry.Dispose();geometry=null;}
            if(disposing&&brush!=null){brush.Dispose();brush=null;}
            base.Dispose(disposing);
        }
    }
    [DllImport("gdi32.dll")]static extern IntPtr CreateCompatibleDC(IntPtr d);
    [DllImport("gdi32.dll")]static extern IntPtr SelectObject(IntPtr d,IntPtr o);
    [DllImport("gdi32.dll")]static extern bool DeleteObject(IntPtr o);
    [DllImport("gdi32.dll")]static extern bool DeleteDC(IntPtr d);
    [DllImport("user32.dll",SetLastError=true)]static extern bool UpdateLayeredWindow(IntPtr h,IntPtr dest,ref Point pt,ref Size size,IntPtr source,ref Point origin,int key,ref uint blend,int flags);

    [StructLayout(LayoutKind.Sequential)]
    struct DibHeader{
        public int size,width,height;
        public short planes,bits;
        public int compression,bytes,x,y,used,important;
    }
    [DllImport("gdi32.dll",SetLastError=true)]
    static extern IntPtr CreateDIBSection(IntPtr dc,ref DibHeader header,uint colors,out IntPtr pixels,IntPtr section,uint offset);
    // Draw directly into the premultiplied surface consumed by UpdateLayeredWindow.
    sealed class FrameBuffer:IDisposable{
        IntPtr dc,bmp,old;
        Bitmap bitmap;
        public Graphics Begin(int w,int h){
            if(bitmap==null||bitmap.Width!=w||bitmap.Height!=h){
                Dispose();
                var header=new DibHeader{size=40,width=w,height=-h,planes=1,bits=32};
                IntPtr data;
                try{
                    dc=CreateCompatibleDC(IntPtr.Zero);
                    if(dc==IntPtr.Zero)throw new System.ComponentModel.Win32Exception();
                    bmp=CreateDIBSection(dc,ref header,0,out data,IntPtr.Zero,0);
                    if(bmp==IntPtr.Zero)throw new System.ComponentModel.Win32Exception();
                    old=SelectObject(dc,bmp);
                    if(old==IntPtr.Zero)throw new System.ComponentModel.Win32Exception();
                    bitmap=new Bitmap(w,h,w*4,PixelFormat.Format32bppPArgb,data);
                }catch{Dispose();throw;}
            }
            var g=Graphics.FromImage(bitmap);g.Clear(Color.Transparent);return g;
        }
        public void Show(Form f,Graphics g){
            g.Flush(FlushIntention.Sync);
            Point pt=f.Location,zero=Point.Empty;Size size=bitmap.Size;uint blend=0x01ff0000;
            if(!UpdateLayeredWindow(f.Handle,IntPtr.Zero,ref pt,ref size,dc,ref zero,0,ref blend,2))
                throw new System.ComponentModel.Win32Exception();
        }
        public void Dispose(){
            if(bitmap!=null){bitmap.Dispose();bitmap=null;}
            if(old!=IntPtr.Zero)SelectObject(dc,old);
            if(bmp!=IntPtr.Zero)DeleteObject(bmp);
            if(dc!=IntPtr.Zero)DeleteDC(dc);
            old=bmp=dc=IntPtr.Zero;
        }
    }
    sealed class Item : IDisposable {
        public int count;
        public bool flash;
        public bool UpdateCount(int value){
            bool before=flash;
            if(value>count)flash=true;
            if(value<count)flash=false;
            bool changed=value!=count||before!=flash;
            count=value;
            return changed;
        }
        public string app;
        public Rectangle box;
        public string label,mark;
        public Action click;
        public IntPtr hwnd;
        public Image image;
        public float hover,scale,left,speed,hoverSpeed;public bool exiting;
        public void Dispose(){if(image!=null)image.Dispose();}
    }
    static void Bloom(Graphics g,RectangleF bounds,Color color){
        using(var shape=new GraphicsPath()){
            shape.AddEllipse(bounds);
            using(var glow=new PathGradientBrush(shape)){
                glow.CenterColor=color;
                glow.SurroundColors=new[]{Color.FromArgb(0,color)};
                g.FillEllipse(glow,bounds);
            }
        }
    }
    [DllImport("user32.dll")]static extern bool RegisterShellHookWindow(IntPtr h);
    [DllImport("user32.dll")]static extern bool DeregisterShellHookWindow(IntPtr h);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern uint RegisterWindowMessage(string name);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern IntPtr FindWindow(string cls,string title);
    [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern IntPtr FindWindowEx(IntPtr parent,IntPtr after,string cls,string title);
    static string AppName(IntPtr h){
        uint pid;GetWindowThreadProcessId(h,out pid);
        try{using(var p=System.Diagnostics.Process.GetProcessById((int)pid))return p.ProcessName;}
        catch(Exception){return "";}
    }
    static int CountHint(string hint){
        // Explorer prefixes the badge with the localized shell attention state
        // while a window is flashing. Only parse the final field of HelpText.
        if(!String.IsNullOrEmpty(hint)){
            int split=hint.LastIndexOfAny(new[]{',','，','、',';'});
            if(split>=0&&hint.Take(split).All(c=>!Char.IsDigit(c)))hint=hint.Substring(split+1);
        }
        var m=Regex.Match(hint??"", @"^\s*([0-9]{1,9})(\+?)\s*(?:(?:new |unread )?(?:messages?|notifications?|items?)|(?:thông báo|tin nhắn|tin)(?: mới| chưa đọc)?|条消息|件)?\s*$",RegexOptions.IgnoreCase);
        // Unknown is not zero. Explorer can return empty properties during a refresh.
        if(!m.Success)return -1;
        int value=Int32.Parse(m.Groups[1].Value);
        return value==99&&m.Groups[2].Length>0?100:value;
    }
    readonly BadgeReader reader=new BadgeReader();
    sealed class BadgeReader {
    AutomationElement[] known=new AutomationElement[0];
    Dictionary<string,int> ReadBadges(){
        var result=new Dictionary<string,int>(StringComparer.OrdinalIgnoreCase);
        var taskbar=FindWindow("Shell_TrayWnd",null);
        if(taskbar==IntPtr.Zero)return null;
        // The hidden Shell_TrayWnd can expose no descendants. Its XAML host
        // can still provide live buttons, including apps opened after takeover.
        bool visible=IsWindowVisible(taskbar);
        var bridge=visible?IntPtr.Zero:FindWindowEx(taskbar,IntPtr.Zero,"Windows.UI.Composition.DesktopWindowContentBridge",null);
        var filter=new PropertyCondition(AutomationElement.ClassNameProperty,"Taskbar.TaskListButtonAutomationPeer");
        {
            var cache=new CacheRequest();
            cache.Add(AutomationElement.NameProperty);cache.Add(AutomationElement.HelpTextProperty);
            cache.Add(AutomationElement.ItemStatusProperty);
            using(cache.Activate()){
                bool reuse=known.Length!=0;
                if(!reuse||visible||bridge!=IntPtr.Zero){
                    var root=AutomationElement.FromHandle(bridge!=IntPtr.Zero?bridge:taskbar);
                    var buttons=root.FindAll(TreeScope.Descendants,filter);
                    if(buttons.Count>0){
                        known=buttons.Cast<AutomationElement>().ToArray();
                        reuse=false;
                    }
                }
                foreach(var button in known){
                    AutomationElement.AutomationElementInformation info;
                    try{info=(reuse?button.GetUpdatedCache(cache):button).Cached;}
                    catch(ElementNotAvailableException){continue;}
                    catch(COMException){continue;}
                    var parts=Regex.Split(info.Name??"",@"\s+[-–—]\s+");
                    var name=parts[0].Trim();
                    int count=Math.Max(CountHint(info.HelpText),CountHint(info.ItemStatus));
                    foreach(var hint in parts.Skip(1))
                        if(Regex.IsMatch(hint,@"[^\d+\s]"))count=Math.Max(count,CountHint(hint));
                    int existing;
                    if(name.Length>0&&(!result.TryGetValue(name,out existing)||count>existing))result[name]=count;
                }
            }
        }
        return result.Count==0?null:result;
    }
    public Dictionary<string,int> TryBadges(){
        lock(this){
            try{return ReadBadges();}
            catch(Exception){return null;}
        }
    }
    }
    static int Unread(string title,string app,Dictionary<string,int> badges){
        int n;
        n=-1;
        if(badges!=null&&!badges.TryGetValue(app,out n)&&!badges.TryGetValue(title,out n))n=-1;
        if(n>0)return n;
        var m=Regex.Match(title,@"^(?:\(([0-9]{1,9}\+?)\)|\[([0-9]{1,9}\+?)\])\s+");
        if(m.Groups[2].Success)return CountHint(m.Groups[2].Value);
        return m.Success?CountHint(m.Groups[1].Value):n;
    }
    static string BadgeText(int count){
        return count>99?"99+":count>0?count.ToString():"";
    }
    static void DrawBadge(Graphics g,Rectangle box,int count,int dpi){
        if(count<=0)return;
        float s=dpi/96f;
        string text=BadgeText(count);
        float h=17*s,w=count>9?(count>99?26:21)*s:h;
        var r=Rectangle.Round(new RectangleF(box.Right-w,box.Top+2*s,w,h));
        using(var path=Round(r,r.Height/2))
        using(var red=new SolidBrush(Rgb(0xe51b31)))
        using(var pen=new Pen(Color.FromArgb(225,Color.White),s)){
            g.FillPath(red,path);g.DrawPath(pen,path);
            using(var font=new Font("Segoe UI",10*s,FontStyle.Bold,GraphicsUnit.Pixel))
            using(var align=new StringFormat{Alignment=StringAlignment.Center,LineAlignment=StringAlignment.Center})
                g.DrawString(text,font,Brushes.White,r,align);
        }
    }
    // A more saturated reflection keeps pastel accents visible on bright backdrops.
    Color Reflection {
        get {
            if(accentIndex==0)return Color.White;
            int floor=Math.Min(accent.R,Math.Min(accent.G,accent.B))*3/4;
            int range=Math.Max(accent.R,Math.Max(accent.G,accent.B))-floor;
            return Color.FromArgb((accent.R-floor)*255/range,(accent.G-floor)*255/range,(accent.B-floor)*255/range);
        }
    }
    void ClearGlass(Graphics g,Rectangle box,bool light,bool live,float scale){
        var r=new Rectangle(box.X,box.Y,box.Width-1,box.Height-1);
        using(var path=Round(r,r.Height/2)){
            var state=g.Save();
            g.SetClip(path,CombineMode.Exclude);
            int depth=(int)(5*scale);
            for(int k=depth;k>0;k--){
                var shadow=Rectangle.Inflate(r,k,k);shadow.Offset(0,(int)(1.6f*scale));
                using(var contour=Round(shadow,shadow.Height/2))
                using(var paint=new SolidBrush(Color.FromArgb((int)((depth-k+1)*14f/depth/scale),0,0,0)))g.FillPath(paint,contour);
            }
            g.Restore(state);
            int alpha=live?(accentIndex>0?21:light?42:40):250;
            using(var fill=new LinearGradientBrush(r,Color.White,Color.Black,90f)){
                fill.InterpolationColors=new ColorBlend{
                    Positions=new[]{0f,.09f,.56f,.94f,1f},
                    Colors=(light?new[]{0xffffff,0xfafafa,0xf4f4f4,0xe1e1e1,0xffffff}:new[]{0x797979,0x121212,0x060606,0x191919,0x525252})
                        .Select(c=>Color.FromArgb(alpha,Rgb(c))).ToArray()};
                g.FillPath(fill,path);
            }
            if(accentIndex>0){
                // Keep the selected hue visible at rest without stacking a heavy gray layer.
                var hue=Reflection;
                using(var tint=new LinearGradientBrush(r,Color.FromArgb(39,hue),Color.FromArgb(60,hue),90f))
                    g.FillPath(tint,path);
            }
            // Keep stationary specular edges independent from pointer motion.
            using(var edge=new LinearGradientBrush(r,Color.White,Color.Transparent,77f)){
                edge.InterpolationColors=new ColorBlend{
                    Positions=new[]{0f,.2f,.5f,.82f,1f},
                    Colors=new[]{Color.White,Color.FromArgb(157,Color.White),Color.FromArgb(40,Color.White),Color.FromArgb(81,Color.White),Color.FromArgb(174,Color.White)}};
                using(var pen=new Pen(edge,scale))g.DrawPath(pen,path);
            }
        }
    }
    void Lens(Graphics g,Rectangle b,bool light,bool active,float hover,float x,float y,float scale){
        var glow=Reflection;
        using(var path=Round(b,b.Height/2)){
            using(var brush=new SolidBrush(Color.FromArgb((active?38:0)+(int)(hover*23),light&&accentIndex==0?Color.Black:glow)))g.FillPath(brush,path);
            if(hover>0){
                float h=b.Height;
                x=Math.Max(b.Left+2,Math.Min(b.Right-2,x));
                y=Math.Max(b.Top+2,Math.Min(b.Bottom-2,y));
                var saved=g.Save();
                g.SetClip(path,CombineMode.Intersect);
                Bloom(g,new RectangleF(x-h*.72f,y-h*.72f,h*1.44f,h*1.44f),Color.FromArgb((int)(hover*104),glow));
                // Only reflect on the nearby rim. Fade through the centre.
                float vertical=(y-b.Top)*2f/h-1f;
                float strength=vertical*vertical;
                float rimY=vertical<0?b.Top+scale:b.Bottom-scale;
                if(strength>.001f)
                    Bloom(g,new RectangleF(x-h*.42f,rimY-2*scale,h*.84f,scale*4),Color.FromArgb((int)(hover*184*strength),glow));
                g.Restore(saved);
            }
            using(var pen=new Pen(Color.FromArgb((active?72:0)+(int)(hover*133),glow),scale))g.DrawPath(pen,path);
        }
    }
    bool CheckGlass(){
        if(HexInk(InkHsv(0,1,1))!="#FF0000"||HexInk(InkHsv(120,1,1))!="#00FF00"||
            HexInk(InkHsv(240,1,1))!="#0000FF"||HexInk(InkHsv(360,0,1))!="#FFFFFF")return false;
        using(var src=new Bitmap(24,24))
        using(var stream=new MemoryStream()){
            src.SetPixel(5,6,Color.FromArgb(128,Color.Blue));
            src.Save(stream,ImageFormat.Png);
            using(var copy=TrayPng(stream.ToArray())){
                if(copy==null||copy.GetPixel(0,0).A!=0||copy.GetPixel(5,6).A!=128)return false;
            }
        }
        if(CountHint("Attention requested, 1")!=1||CountHint("Attention requested, 99+")!=100||
           CountHint("Attention requested")!=-1||CountHint("1 running window")!=-1||CountHint("")!=-1||CountHint("0")!=0||
           CountHint("25 tin nhắn chưa đọc")!=25||Unread("[23] Zalo","Zalo",null)!=23||
           Unread("Zalo","Zalo",new Dictionary<string,int>{{"Zalo",17}})!=17)return false;
        var alert=new Item();
        if(!alert.UpdateCount(3)||!alert.flash)return false;
        alert.flash=false;
        if(alert.UpdateCount(3)||alert.flash||!alert.UpdateCount(2)||alert.flash||alert.count!=2||
           !alert.UpdateCount(4)||!alert.flash||!alert.UpdateCount(0)||alert.flash||alert.count!=0)return false;
        if(BadgeText(0)!=""||BadgeText(1)!="1"||BadgeText(99)!="99"||BadgeText(100)!="99+"||
           BadgeText(CountHint("99+"))!="99+"||BadgeText(Unread("(99+) Chat","App",new Dictionary<string,int>()))!="99+")return false;
        var samples=new HashSet<int>();
        using(var image=new Bitmap(140,72))
        using(var g=Graphics.FromImage(image)){
            var box=new Rectangle(10,10,120,46);
            g.SmoothingMode=SmoothingMode.AntiAlias;
            var button=Rectangle.Inflate(box,-1,-1);
            for(int i=0;i<accents.Length;i++){
                ChooseColor(i,false);
                g.Clear(Color.Black);ClearGlass(g,box,false,true,1);
                Lens(g,button,false,false,1,34,21,1);
                var upper=image.GetPixel(34,21);
                samples.Add(upper.ToArgb());
                g.Clear(Color.Black);ClearGlass(g,box,false,true,1);
                Lens(g,button,false,false,1,34,47,1);
                if(upper.ToArgb()==image.GetPixel(34,21).ToArgb())return false;
            }
            foreach(bool light in new[]{true,false}){
                ChooseColor(7,light);
                foreach(int direction in new[]{-1,0,1}){
                    g.Clear(Color.Transparent);
                    Lens(g,button,light,false,1,70,33+direction*20,1);
                    int topAlpha=image.GetPixel(70,button.Top+1).A;
                    int bottomAlpha=image.GetPixel(70,button.Bottom-2).A;
                    if(direction==0?Math.Abs(topAlpha-bottomAlpha)>10:
                        direction*(bottomAlpha-topAlpha)<60)return false;
                }
                g.Clear(Color.Transparent);ClearGlass(g,box,light,true,1);
                var idle=image.GetPixel(70,32);
                if(idle.R-idle.G<35||idle.G-idle.B<25||idle.A>85)return false;
                {
                    var baseline=new int[image.Width,image.Height];
                    for(int x=0;x<image.Width;x++)for(int y=0;y<image.Height;y++)baseline[x,y]=image.GetPixel(x,y).ToArgb();
                    foreach(int x in new[]{10,129})foreach(int y in new[]{10,55})
                        Lens(g,button,light,false,1,x,y,1);
                    for(int x=0;x<image.Width;x++)for(int y=0;y<image.Height;y++){
                        if(!Rectangle.Inflate(button,2,2).Contains(x,y)&&image.GetPixel(x,y).ToArgb()!=baseline[x,y])return false;
                    }
                }
                Lens(g,button,light,false,1,36,33,1);
                var spot=image.GetPixel(36,33);
                if(spot.R<=spot.G||spot.G<=spot.B)return false;
            }
            foreach(int count in new[]{-1,0,1,2,42,99,100,128}){
                g.Clear(Color.Transparent);
                DrawBadge(g,new Rectangle(20,8,42,46),count,96);
                if(image.GetPixel(40,51).A!=0)return false;
                if((image.GetPixel(56,18).A>0)!=(count>0))return false;
            }
        }
        return samples.Count==accents.Length;
    }
    static void ToggleWindow(IntPtr h){
        if(GetForegroundWindow()==h&&!IsIconic(h))ShowWindowAsync(h,6);else FocusWindow(h);
    }
}
