using System;
using System.IO;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Windows.Forms;
using System.Linq;
using System.Text;
using System.Diagnostics;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Windows.Automation;
using System.Net.NetworkInformation;

partial class Desk {
    [DllImport("user32.dll")]static extern int GetDpiForWindow(IntPtr h);
    sealed class Options {
        public bool all=true, local=true, limited=true, percent=true, network=true, audio=true, battery=true, shortcuts=true, light=false, top=false;
        public int focusMinutes=25,size=26,accent=7,clockSize=13,pinIndex=0;
        public string monitor="",clock="HH:mm",font="Segoe UI",ink="";
        public List<string> pins=new List<string>(),stars=new List<string>(),recent=new List<string>(),order=new List<string>();
        public List<string> vsPins=new List<string>();
        public List<string> buttons=new List<string>{"monitor","tray","quick","clock","settings"};
        public Dictionary<string,int[]> positions=new Dictionary<string,int[]>();
        public List<Folder> folders=new List<Folder>();
    }
    sealed class Folder {
        public string name;public int color;
        public List<string> apps=new List<string>();
    }
    Options opt=new Options();
    readonly string file=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"WorkSpace","Desktop","dock-v2.json");
    readonly List<Strip> strips=new List<Strip>();
    readonly List<Timer> timers=new List<Timer>();
    Utility settings,popup;
    NotifyIcon tray;
    bool running,stopping;
    System.Threading.Mutex singleDock;
    string popupId;
    void Save(){
        if(smoke)return;
        try{
            Directory.CreateDirectory(Path.GetDirectoryName(file));
            string tmp=file+"."+GetCurrentProcessId()+".tmp";
            File.WriteAllText(tmp,json.Serialize(opt),Encoding.UTF8);
            if(File.Exists(file))File.Replace(tmp,file,file+".bak");else File.Move(tmp,file);
        }catch(Exception e){MessageBox.Show(e.Message,"Desktop");}
    }
    void Load(){
        if(smoke)return;
        foreach(var name in new[]{file,file+".bak"})try{
            if(!File.Exists(name))continue;
            var v=json.Deserialize<Options>(File.ReadAllText(name));
            if(v==null||v.size<16||v.size>48||v.clockSize<10||v.clockSize>20||v.accent<0||v.accent>=accents.Length||
              v.buttons==null||!v.buttons.OrderBy(x=>x).SequenceEqual(new Options().buttons.OrderBy(x=>x))||
              v.positions==null||v.pins==null||v.recent==null||v.stars==null||v.order==null||v.folders==null||
              v.folders.Any(g=>g==null||g.apps==null||g.color<0||g.color>=accents.Length)||!formats.Contains(v.clock))continue;
            if(v.focusMinutes<5||v.focusMinutes>180)v.focusMinutes=25;
            v.vsPins=(v.vsPins??new List<string>()).Where(LocalDestination).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
            opt=v;break;
        }catch(Exception){}
    }
    static readonly string[] formats={"HH:mm","HH:mm:ss","hh:mm tt","HH:mm  dd/MM","HH:mm:ss  dd/MM",
        "HH:mm  dd'/'MM'/'yyyy","HH:mm:ss  dd'/'MM'/'yyyy","dd'/'MM'/'yyyy  HH:mm","yyyy-MM-dd  HH:mm","dd'/'MM'/'yyyy","yyyy-MM-dd"};
    void Later(int ms,Action fn){
        var timer=new Timer{Interval=ms};timers.Add(timer);timer.Tick+=(o,e)=>fn();timer.Start();
    }
    void Post(Action fn){
        try{if(!dispatch.IsDisposed)dispatch.BeginInvoke(fn);}catch(InvalidOperationException){}
    }
    void LaunchPreview(){
        ShowSettings();
        if(smoke){Post(()=>{
            if(CanUseBackdrop(settings)||settings.Owner!=null||settings.Opacity!=1)Environment.Exit(21);
            using(var sample=new Tile{Chip=Color.Black}){
                settings.Controls.Add(sample);
                var colour=ClockColour(settings,sample);
                if(!colour.HasValue||HexInk(colour.Value)!="#EEDEF0")Environment.Exit(25);
            }
            using(var panel=new Utility{TopMost=true,FormBorderStyle=FormBorderStyle.None}){
                if(!CanUseBackdrop(panel))Environment.Exit(22);
                panel.TopMost=false;
                if(CanUseBackdrop(panel))Environment.Exit(23);
            }
            StartDock();
            if(strips.Count!=Screen.AllScreens.Length*3||strips.Any(s=>s.part==1&&(s.Number(0)==null||s.Number(1)==null||s.Number(10)!=null)))Environment.Exit(2);
            var order=new List<string>{"a","b","c"};MoveBefore(order,"b","a");
            if(String.Join("",order)!="bac")Environment.Exit(3);
            var roundtrip=json.Deserialize<Options>(json.Serialize(opt));
            if(!roundtrip.buttons.SequenceEqual(opt.buttons)||roundtrip.size!=opt.size||roundtrip.focusMinutes!=opt.focusMinutes)Environment.Exit(4);
            foreach(var s in strips.Where(v=>v.part==1))s.CheckDrag();
            apps.Add(new AppEntry{id="demo",title="Sample"});
            opt.pins.Add("demo");
            strips[1].Number(0)();
            if(expanded!=strips[1].view||popup!=null||!strips[1].CheckPinKey())Environment.Exit(7);
            strips[1].Number(0)();
            if(expanded!=null)Environment.Exit(8);
            apps.Clear();opt.pins.Remove("demo");
            var anchor=strips[2].view;
            for(int n=0;n<40;n++)apps.Add(new AppEntry{id="demo"+n,title="Desktop "+n});
            Catalogue(strips[0].view,false);ClosePopup();apps.Clear();
            StatusPanel(anchor);ClosePopup();Calendar(anchor);ClosePopup();MonitorPanel(anchor);ClosePopup();
            JoinWifi(anchor,KnownNetwork.DemoNetwork());
            if(popup==null||!popup.Controls.OfType<TextBox>().Any(t=>t.Visible&&t.UseSystemPasswordChar&&t.Enabled))Environment.Exit(27);
            ClosePopup();
            Mixer(anchor);ClosePopup();
            TrayGrid(anchor,anchor.Left,Enumerable.Range(0,12).Select(n=>new TrayEntry{sprite=SampleIcon(n),path=@"C:\Demo\Desktop.exe"}).ToList());
            if(popup==null||popupId!="tray")Environment.Exit(26);
            var grid=popup;
            var rightClick=typeof(Control).GetMethod("OnMouseClick",System.Reflection.BindingFlags.NonPublic|System.Reflection.BindingFlags.Instance);
            rightClick.Invoke(grid,new object[]{new MouseEventArgs(MouseButtons.Right,1,grid.Width*30/230,grid.Width*30/230,0)});
            if(popup!=grid||!grid.Visible||trayOptions==null||!trayOptions.Visible)Environment.Exit(30);
            var submenu=trayOptions;
            ClosePopup();
            if(!submenu.IsDisposed||trayOptions!=null)Environment.Exit(31);
            var demoRows=Enumerable.Range(1,14).Select(n=>new JumpRow{section=n<=6?"Recent":"Tasks",title="Demo "+n,id=n.ToString()}).ToList();
            demoRows[1].project=@"C:\Demo\Sample.sln";
            if(demoRows[0].Matches(new JumpRow{section="Tasks",title="Demo 1",id="1"}))Environment.Exit(9);
            Action nothing=()=>{};
            ActionSheet(anchor,anchor.Left,"Visual Studio",new List<Tuple<string,string,Action>>{
                Tuple.Create("\uE710","Mở ứng dụng",nothing),Tuple.Create("\uE718","Ghim ứng dụng",nothing),
                Tuple.Create("\uE921","Thu nhỏ",nothing),Tuple.Create("\uE8BB","Đóng cửa sổ",nothing)
            },demoRows,r=>{});
            if(popup==null||!popup.Visible||popupId!="action")Environment.Exit(10);
            var simulate=typeof(Control).GetMethod("OnMouseClick",System.Reflection.BindingFlags.NonPublic|System.Reflection.BindingFlags.Instance);
            Action<int> pressPin=y=>simulate.Invoke(popup,new object[]{new MouseEventArgs(MouseButtons.Left,1,popup.Width*330/356,popup.Width*y/356,0)});
            pressPin(124);
            if(json.Deserialize<Options>(json.Serialize(opt)).vsPins.SingleOrDefault()!=demoRows[1].project)Environment.Exit(28);
            pressPin(92);
            if(opt.vsPins.Count!=0)Environment.Exit(29);
            ClosePopup();
            WindowList(anchor,Enumerable.Range(1,23).Select(n=>new KeyValuePair<IntPtr,string>(new IntPtr(n),"App "+n)).ToList(),anchor.Left);
            if(popup==null||!popup.Visible||popupId!="tray")Environment.Exit(6);
            ClosePopup();
            StopDock();ExitThread();
        });return;}
        tray=new NotifyIcon{Icon=settings.Icon,Text="WorkSpace Desktop",Visible=true};
        var menu=new ContextMenuStrip();
        menu.Items.Add("Desktop",null,(o,e)=>ShowSettings());
        menu.Items.Add("Floating Taskbar",null,(o,e)=>{if(running)StopDock();else TryStart();});
        menu.Items.Add("Thoát Desktop",null,(o,e)=>ExitThread());
        tray.ContextMenuStrip=menu;
        tray.MouseClick+=(o,e)=>{if(e.Button==MouseButtons.Left)ShowSettings();};
    }
    protected override void ExitThreadCore(){
        StopDock();
        if(focusTimer!=null)focusTimer.Dispose();
        iconQueue.CompleteAdding();
        foreach(var image in iconCache.Values)image.Dispose();
        if(tray!=null){tray.Visible=false;tray.ContextMenuStrip.Dispose();tray.Dispose();tray=null;}
        if(settings!=null)settings.Dispose();
        dispatch.Dispose();base.ExitThreadCore();
    }
    void Receive(string packet){
        try{
            var input=json.Deserialize<Dictionary<string,object>>(packet);
            var cfg=(Dictionary<string,object>)input["config"];
            var action=(string)input["action"];
            if(cfg.ContainsKey("lang"))lang=Math.Max(0,Array.IndexOf(new[]{"vi","en","zh","ja"},cfg["lang"] as string));
            if(action=="bar"){if(running)StopDock();else StartDock();}
            if(action=="settings"){if(settings!=null&&settings.Visible)settings.Hide();else ShowSettings();}
            var active=new List<string>();if(running)active.Add("bar");if(settings!=null&&settings.Visible)active.Add("settings");
            Console.WriteLine(json.Serialize(new {active=active.ToArray()}));
        }catch(Exception e){Console.WriteLine(json.Serialize(new{error=e.Message}));}
    }
    void TryStart(){
        try{StartDock();}catch(Exception e){
            replaceBar=false;ShowSettings();
            MessageBox.Show(settings,e.Message,"Desktop",MessageBoxButtons.OK,MessageBoxIcon.Warning);
        }
    }
    static string Topology(){return String.Join("|",Screen.AllScreens.Select(s=>s.DeviceName+s.Bounds.ToString()+s.Primary));}
    void StartDock(){
        StopDock();running=true;
        try{
            if(!smoke){
                bool created;
                singleDock=new System.Threading.Mutex(false,@"Local\WorkSpace.Desktop.Dock.v2",out created);
                if(!created)throw new InvalidOperationException(T("Thanh nổi đang chạy ở phiên Desktop khác.","Another Desktop dock is running.","已有其他任务栏运行。","別のバーが実行中です。"));
            }
            var displays=Screen.AllScreens;
            var one=displays.FirstOrDefault(s=>s.DeviceName==opt.monitor)??Screen.PrimaryScreen;
            var chosen=opt.all?displays:new[]{one};
            Palette(opt.light);
            if(!smoke)ScanBadges();
            foreach(var display in chosen)for(int i=0;i<3;i++)strips.Add(new Strip(this,display,i));
            RefreshWindows();
            foreach(var s in strips)s.Show();
            if(!smoke){
                InstallKeys();
                if(replaceBar)TakeBar(strips[0].view);
                string setup=Topology();
                Later(1500,()=>{if(Topology()!=setup){Post(()=>{if(running)TryStart();});return;}CheckBars();});
                Later(900,RefreshWindows);Later(120,CollapseOutside);Later(2400,ScanBadges);
                StartCatalogue();
            }
            if(settings!=null&&settings.Visible)settings.Hide();
        }catch{StopDock();throw;}
    }
    void StopDock(){
        if(stopping)return;
        stopping=true;running=false;expanded=null;
        try{
            System.Threading.Interlocked.Increment(ref jumpRequest);
            System.Threading.Interlocked.Increment(ref trayRequest);
            foreach(var t in timers)t.Dispose();timers.Clear();RemoveKeys();ReleaseBar();ClosePopup();
            foreach(var s in strips)s.Dispose();strips.Clear();lastWindows.Clear();appNames.Clear();windowsReady=false;
        }finally{if(singleDock!=null){singleDock.Dispose();singleDock=null;}stopping=false;}
    }
    List<KeyValuePair<IntPtr,string>> lastWindows=new List<KeyValuePair<IntPtr,string>>();
    Dictionary<string,int> counts=new Dictionary<string,int>(StringComparer.OrdinalIgnoreCase);
    bool reading;
    void ScanBadges(){
        if(reading)return;reading=true;
        System.Threading.ThreadPool.QueueUserWorkItem(delegate{
            var data=reader.TryBadges();
            Post(()=>{reading=false;if(!running||data==null)return;
                if(counts.Count>256)counts.Clear();
                foreach(var pair in data)if(pair.Value>=0)counts[pair.Key]=pair.Value;
                foreach(var s in strips)s.Badges(data);
            });
        });
    }
    static int Capacity(int available,int slot,bool limited,int count){
        int max=Math.Max(1,available/slot-1);
        if(count>max)max=Math.Max(0,max-1);
        return limited?Math.Min(max,9):max;
    }
    // Three islands. Try a small push first, then slide along the closest free edge.
    static Rectangle Inside(Rectangle a,Rectangle r){
        r.X=Math.Max(a.Left,Math.Min(a.Right-r.Width,r.Left));
        r.Y=Math.Max(a.Top,Math.Min(a.Bottom-r.Height,r.Top));return r;
    }
    static Rectangle Nearest(Rectangle a,Rectangle wanted,List<Rectangle> fixedRects){
        if(a.Contains(wanted)){
            bool free=true;
            foreach(var box in fixedRects)if(box.IntersectsWith(wanted)){free=false;break;}
            if(free)return wanted;
        }
        var xs=new List<int>{wanted.X,a.Left,a.Right-wanted.Width};
        var ys=new List<int>{wanted.Y,a.Top,a.Bottom-wanted.Height};
        foreach(var r in fixedRects){xs.Add(r.Left-wanted.Width);xs.Add(r.Right);ys.Add(r.Top-wanted.Height);ys.Add(r.Bottom);}
        double best=double.MaxValue;var chosen=Inside(a,wanted);
        foreach(int x in xs)foreach(int y in ys){
            var r=new Rectangle(x,y,wanted.Width,wanted.Height);
            if(!a.Contains(r)||fixedRects.Any(other=>other.IntersectsWith(r)))continue;
            double dx=x-wanted.X,dy=y-wanted.Y,cost=dx*dx+dy*dy;
            if(cost<best){chosen=r;best=cost;}
        }
        return chosen;
    }
    static void Settle(Rectangle a,Rectangle[] boxes,int moved){
        var occupied=new List<Rectangle>();
        for(int i=0;i<boxes.Length;i++){
            if(i==moved)continue;
            var original=boxes[i];
            if(moved>=0&&boxes[moved].IntersectsWith(original)){
                var overlap=Rectangle.Intersect(original,boxes[moved]);
                int shift=Math.Min(8,Math.Min(overlap.Width,overlap.Height));
                if(overlap.Width<overlap.Height)original.X+=original.Left<boxes[moved].Left?-shift:shift;
                else original.Y+=original.Top<boxes[moved].Top?-shift:shift;
            }
            boxes[i]=Nearest(a,original,occupied);occupied.Add(boxes[i]);
        }
        if(moved>=0)boxes[moved]=Nearest(a,boxes[moved],occupied);
    }
    static bool LayoutCheck(){
        var area=new Rectangle(-1920,-71,1920,1200);
        var boxes=new[]{new Rectangle(-1280,980,70,68),new Rectangle(-1190,980,456,68),new Rectangle(-702,980,320,68)};
        for(int i=0;i<300;i++){
            int m=i%3;boxes[m].Location=new Point(-1200+i*3,980+(i%9)*3);
            Settle(area,boxes,m);
            for(int j=0;j<3;j++){
                if(!area.Contains(boxes[j]))return false;
                for(int k=0;k<j;k++)if(boxes[j].IntersectsWith(boxes[k]))return false;
            }
        }
        return true;
    }
    void MoveGroup(Strip moving,Point requested,bool save){
        var peers=strips.Where(s=>s.display.DeviceName==moving.display.DeviceName).ToArray();
        var boxes=peers.Select(s=>s.view.Bounds).ToArray();
        int index=Array.IndexOf(peers,moving);
        boxes[index].Location=requested;
        Settle(moving.area,boxes,index);
        for(int j=0;j<peers.Length;j++)peers[j].Place(boxes[j].Location,save);
        if(save)Save();
    }
    static void WindowsLogo(Graphics g,Rectangle b,int size){
        var state=g.Save();
        g.TranslateTransform(b.Left+(b.Width-size)/2f,b.Top+(b.Height-size)/2f);
        g.ScaleTransform(size/32f,size/32f);
        using(var brush=new SolidBrush(Rgb(0x00adef))){
            // Four panes from the supplied SVG, mirrored across the horizontal gap.
            for(int n=0;n<2;n++){
                using(var p=new GraphicsPath()){
                    p.AddLine(30,15,17,15);p.AddBezier(17,15,16.4f,15,16,14.6f,16,14);
                    p.AddLine(16,14,16,3.3f);p.AddBezier(16,3.3f,16,2.8f,16.4f,2.4f,16.8f,2.3f);
                    p.AddLine(16.8f,2.3f,29.8f,0);p.AddBezier(29.8f,0,30.5f,-.1f,31,.3f,31,1);
                    p.AddLine(31,1,31,14);p.AddBezier(31,14,31,14.6f,30.6f,15,30,15);p.CloseFigure();
                    p.AddLine(13,15,1,15);p.AddBezier(1,15,.4f,15,0,14.6f,0,14);
                    p.AddLine(0,14,0,6);p.AddBezier(0,6,0,5.5f,.4f,5.1f,.8f,5);
                    p.AddLine(.8f,5,12.8f,3);p.AddBezier(12.8f,3,13.5f,2.9f,14,3.3f,14,4);
                    p.AddLine(14,4,14,14);p.AddBezier(14,14,14,14.6f,13.6f,15,13,15);p.CloseFigure();g.FillPath(brush,p);
                }
                g.TranslateTransform(0,32);g.ScaleTransform(1,-1);
            }
        }
        g.Restore(state);
    }
    int pinPage;
    Utility expanded;
    bool heldOutside;
    void ExpandPins(Form owner){
        ClosePopup();
        pinPage=0;
        expanded=expanded==owner?null:owner as Utility;
        RefreshWindows();
    }
    void CollapseOutside(){
        if(expanded==null){heldOutside=false;return;}
        bool down=Held(1)||Held(2);
        if(down&&!heldOutside&&expanded!=null&&!expanded.Bounds.Contains(Cursor.Position)&&popup==null){
            expanded=null;RefreshWindows();
        }
        heldOutside=down;
    }
    AppEntry Pinned(string key){
        return key!=null&&key.StartsWith("pin:",StringComparison.Ordinal)?apps.FirstOrDefault(a=>a.id==key.Substring(4)):null;
    }
    void RefreshWindows(){
        if(!running)return;
        var windows=Windows();
        if(smoke)for(int n=1;n<=13;n++)windows.Add(new KeyValuePair<IntPtr,string>(new IntPtr(n),"Sample "+n));
        var previous=new Dictionary<IntPtr,int>(lastWindows.Count);
        for(int n=0;n<lastWindows.Count;n++)previous[lastWindows[n].Key]=n;
        if(!smoke&&windowsReady&&apps.Count>0){
            bool changed=false;
            foreach(var pair in windows.Where(w=>!previous.ContainsKey(w.Key)).Reverse()){
                var app=Identify(pair.Key,AppNameSafe(pair.Key));
                if(app!=null){Recent(opt.recent,app.id);changed=true;}
            }
            if(changed)Save();
        }
        var sorted=windows.OrderBy(w=>Rank(opt.order,AppNameSafe(w.Key))).ThenBy(w=>{int index;return previous.TryGetValue(w.Key,out index)?index:Int32.MaxValue;}).ToList();
        lastWindows=sorted;windowsReady=true;
        var byScreen=opt.local&&!smoke?sorted.ToLookup(w=>Screen.FromHandle(w.Key).DeviceName):null;
        foreach(var set in strips.GroupBy(s=>s.display.DeviceName)){
            var parts=set.ToArray();
            if(parts.Any(s=>s.Dragging))continue;
            var local=byScreen==null?sorted:byScreen[set.Key].ToList();
            parts[0].Update(null,0);parts[2].Update(null,0);
            parts[1].Update(local,parts[0].width+parts[2].width+40);
            int x=(parts[0].area.Width-parts.Sum(s=>s.width)-24)/2;
            var layout=parts.Select(part=>{var r=part.Position(x);x+=part.width+12;return r;}).ToArray();
            Settle(parts[0].area,layout,-1);
            for(int n=0;n<parts.Length;n++)parts[n].Target(layout[n].Location);
        }
        foreach(var h in appNames.Keys.Except(windows.Select(w=>w.Key)).ToArray())appNames.Remove(h);
    }
    readonly Dictionary<IntPtr,string> appNames=new Dictionary<IntPtr,string>();
    bool windowsReady;
    string AppNameSafe(IntPtr h){
        string name;if(!appNames.TryGetValue(h,out name))appNames[h]=name=smoke?h.ToString():AppName(h);
        return name;
    }
    static int Rank(List<string> list,string key){int n=list.IndexOf(key);return n<0?Int32.MaxValue:n;}
    static void MoveBefore(List<string> list,string src,string dst){
        if(src==dst||!list.Contains(dst))return;
        int index=list.IndexOf(dst);list.Remove(src);list.Insert(Math.Min(index,list.Count),src);
    }
    void Reorder(string src,string dest,int part){
        if(part==2)MoveBefore(opt.buttons,src,dest);
        if(part==1){
            opt.order=lastWindows.Select(w=>AppNameSafe(w.Key)).Concat(opt.order).Distinct().Take(512).ToList();
            MoveBefore(opt.order,src,dest);
        }
        Save();RefreshWindows();
    }
    [DllImport("user32.dll")]static extern short GetAsyncKeyState(int key);
    [DllImport("user32.dll")]static extern void keybd_event(byte key,byte scan,uint flags,UIntPtr extra);
    delegate IntPtr KeyProc(int code,IntPtr w,IntPtr l);
    [DllImport("user32.dll")]static extern IntPtr SetWindowsHookExW(int id,KeyProc cb,IntPtr module,uint thread);
    [DllImport("kernel32.dll",CharSet=CharSet.Unicode)]static extern IntPtr GetModuleHandle(string name);
    [DllImport("user32.dll")]static extern bool UnhookWindowsHookEx(IntPtr hook);
    [DllImport("user32.dll")]static extern IntPtr CallNextHookEx(IntPtr hook,int code,IntPtr w,IntPtr l);
    KeyProc keyCallback;IntPtr hook;
    bool[] down=new bool[10];
    static bool Held(int k){return (GetAsyncKeyState(k)&0x8000)!=0;}
    void InstallKeys(){
        if(!opt.shortcuts)return;
        keyCallback=(code,w,l)=>{
            if(code>=0&&running){
                int n=Marshal.ReadInt32(l)-48;
                if(n>=0&&n<=9&&(Marshal.ReadInt32(l,8)&16)==0){
                    bool up=w.ToInt32()==257||w.ToInt32()==261;
                    if(down[n]){if(up)down[n]=false;return new IntPtr(1);}
                    if(!up&&(Held(91)||Held(92))&&!Held(16)&&!Held(17)&&!Held(18)){
                        var strip=strips.FirstOrDefault(s=>s.part==1&&s.display.Bounds.Contains(Cursor.Position));
                        var target=strip==null?null:strip.Number(n);
                        if(target!=null){
                            down[n]=true;
                            keybd_event(0xff,0,0,UIntPtr.Zero);keybd_event(0xff,0,2,UIntPtr.Zero);
                            Post(()=>{if(running&&strips.Contains(strip))target();});return new IntPtr(1);
                        }
                    }
                }
            }
            return CallNextHookEx(hook,code,w,l);
        };
        hook=SetWindowsHookExW(13,keyCallback,GetModuleHandle(null),0);
        if(hook==IntPtr.Zero)throw new InvalidOperationException("Windows · Win + 0–9");
    }
    void RemoveKeys(){
        if(hook!=IntPtr.Zero)UnhookWindowsHookEx(hook);
        hook=IntPtr.Zero;Array.Clear(down,0,10);
    }
    void WindowsPanel(byte key){
        ClosePopup();
        keybd_event(91,0,0,UIntPtr.Zero);keybd_event(key,0,0,UIntPtr.Zero);
        keybd_event(key,0,2,UIntPtr.Zero);keybd_event(91,0,2,UIntPtr.Zero);
    }
    sealed class Strip:IDisposable{
        readonly Desk d;
        public readonly Utility view;
        public readonly Screen display;
        public Rectangle area;
        public readonly int part;
        readonly int size,slot,height,pad,dpi;
        readonly string key;
        readonly FrameBuffer buffer=new FrameBuffer();
        Font cachedClock;
        readonly Timer motion=new Timer{Interval=16};
        readonly Timer hold=new Timer{Interval=2000};
        bool movingStrip;int mouseStartY;
        Glass glass;
        public int width;
        List<Item> list=new List<Item>(),gone=new List<Item>();
        List<KeyValuePair<IntPtr,string>> more=new List<KeyValuePair<IntPtr,string>>();
        Item hot,pressed;
        Point mouse=new Point(-1,-1),origin,anchor;
        bool drag,arrange,placed;
        IntPtr focus;
        int destination,goalY;
        public bool Dragging{get{return drag||pressed!=null;}}
        float squash,velocity;
        public void Place(Point pt,bool save){
            int delta=Math.Abs(pt.X-view.Left)+Math.Abs(pt.Y-view.Top);
            destination=pt.X;goalY=pt.Y;Locate(pt.X,pt.Y);
            if(delta>0){velocity=Math.Min(2.8f,velocity+delta*.16f);motion.Start();}
            if(save)d.opt.positions[key]=new[]{pt.X-area.Left,pt.Y-area.Top,area.Height,view.Height};
        }
        int Px(int n){return (int)Math.Round(n*dpi/96.0);}
        public Strip(Desk owner,Screen screen,int group){
            d=owner;display=screen;part=group;key=screen.DeviceName+"#"+part;
            area=d.replaceBar?screen.Bounds:screen.WorkingArea;
            view=new Utility{Layer=true,Passive=true,ShowInTaskbar=false,TopMost=!smoke,FormBorderStyle=FormBorderStyle.None,StartPosition=FormStartPosition.Manual,Location=area.Location,Size=new Size(120,60)};
            dpi=Math.Max(96,GetDpiForWindow(view.Handle));size=Px(d.opt.size);slot=size+Px(16);height=size+Px(20);pad=Px(9);
            glass=new Glass(view.Bounds);
            try{glass.Init();view.Owner=glass;}catch{glass.Dispose();glass=null;if(smoke)throw;}
            motion.Tick+=(o,e)=>Animate();
            hold.Tick+=(o,e)=>{
                hold.Stop();
                BeginHold(view.Capture,Held(1));
            };
            view.MouseDown+=(o,e)=>{
                if(e.Button!=MouseButtons.Left)return;
                mouseStartY=e.Y;pressed=Hit(e.Location);origin=Cursor.Position;anchor=view.Location;
                if(d.popup!=null&&(pressed==null||pressed.app!=d.popupId))d.ClosePopup();
                if(d.settings!=null&&d.settings.Visible&&d.settings.FormBorderStyle==FormBorderStyle.None&&
                   (pressed==null||pressed.app!="settings"))d.settings.Hide();
                arrange=pressed!=null&&part!=0&&!Held(16)&&pressed.app!="more";
                view.Capture=true;hold.Start();
            };
            view.MouseMove+=(o,e)=>{
                mouse=e.Location;var previous=hot;hot=Hit(mouse);
                if(previous!=hot&&hot!=null&&!drag)velocity=.92f;
                if(view.Capture&&e.Button==MouseButtons.Left){
                    var p=Cursor.Position;int dx=p.X-origin.X,dy=p.Y-origin.Y;
                    if(!drag&&Math.Max(Math.Abs(dx),Math.Abs(dy))>Px(6)){hold.Stop();drag=true;velocity=2.1f;d.ClosePopup();}
                    if(drag&&!arrange){velocity=Math.Max(-2.7f,Math.Min(2.7f,velocity+(e.Y-mouseStartY)*.075f));mouseStartY=e.Y;}
                    if(drag&&!arrange)d.MoveGroup(this,new Point(anchor.X+dx,anchor.Y+dy),false);
                }
                motion.Start();
            };
            view.MouseLeave+=(o,e)=>{if(!drag)mouse=new Point(-1,-1);hot=null;motion.Start();};
            view.MouseCaptureChanged+=(o,e)=>{
                if(!view.Capture){hold.Stop();movingStrip=false;view.Cursor=Cursors.Default;}
                if(!view.Capture&&Control.MouseButtons!=MouseButtons.None){
                    pressed=null;drag=false;motion.Start();
                }
            };
            view.MouseUp+=(o,e)=>{
                var target=Hit(e.Location);
                if(e.Button==MouseButtons.Right){d.Actions(target,view,e.Location,part);return;}
                if(e.Button!=MouseButtons.Left)return;
                hold.Stop();movingStrip=false;view.Cursor=Cursors.Default;
                var item=pressed;pressed=null;view.Capture=false;
                if(!view.ClientRectangle.Contains(e.Location))mouse=new Point(-1,-1);
                if(drag&&arrange&&item!=null){
                    item.left=DragX(item,e.X);
                    velocity=-1.5f;
                    if(e.Y<pad||e.Y>height+pad||e.X<pad||e.X>view.Width-pad)target=null;
                }
                bool moved=drag;drag=false;
                if(moved){
                    if(arrange&&target!=null&&item!=null&&item!=target&&target.app!="more"){
                        var pin=d.Pinned(item.app);var destPin=d.Pinned(target.app);
                        if(pin!=null||destPin!=null){if(pin!=null&&destPin!=null){MoveBefore(d.opt.pins,pin.id,destPin.id);d.Save();}d.RefreshWindows();motion.Start();return;}
                        if(part==1&&(item.hwnd==IntPtr.Zero||target.hwnd==IntPtr.Zero)){
                            d.opt.pinIndex=list.IndexOf(item.hwnd==IntPtr.Zero?target:item);
                            d.Save();d.RefreshWindows();motion.Start();return;
                        }
                        if(part==1&&item.hwnd!=IntPtr.Zero&&target.hwnd!=IntPtr.Zero&&item.app==target.app){
                            int a=d.lastWindows.FindIndex(w=>w.Key==item.hwnd),b=d.lastWindows.FindIndex(w=>w.Key==target.hwnd);
                            if(a>=0&&b>=0){var w=d.lastWindows[a];d.lastWindows.RemoveAt(a);d.lastWindows.Insert(b,w);}
                        }
                        d.Reorder(item.app,target.app,part);
                    }else if(!arrange){
                        d.MoveGroup(this,view.Location,true);
                    }
                }else if(target!=null&&target==item)target.click();
                motion.Start();
            };
            if(part==1&&!smoke){
                view.ShellMessage=RegisterWindowMessage("SHELLHOOK");
                view.Attention=(h,alert)=>{
                    var i=list.Find(x=>x.hwnd==h);
                    if(i!=null){i.flash=alert;motion.Start();d.ScanBadges();}
                };
                RegisterShellHookWindow(view.Handle);
            }
        }
        public void Show(){if(glass!=null)glass.Show();view.Show();Paint();}
        public void Dispose(){
            hold.Dispose();motion.Dispose();buffer.Dispose();if(cachedClock!=null)cachedClock.Dispose();if(part==1&&!smoke)DeregisterShellHookWindow(view.Handle);
            foreach(var i in list.Concat(gone))i.Dispose();
            view.Dispose();if(glass!=null)glass.Dispose();
        }
        public bool CheckPinKey(){
            var first=list.FirstOrDefault(x=>x.app=="pin:demo");
            if(first==null||Number(1)!=first.click)return false;
            Number(2)();return d.expanded==view;
        }
        public Action Number(int n){
            if(n==0)return list.First(pin=>pin.hwnd==IntPtr.Zero&&pin.app=="pins").click;
            if(n<1||n>9)return null;
            if(d.expanded==view){
                var pinned=list.Where(x=>x.app.StartsWith("pin:",StringComparison.Ordinal)).ElementAtOrDefault(n-1);
                return pinned==null?(Action)(()=>{}):pinned.click;
            }
            var i=list.Where(x=>x.hwnd!=IntPtr.Zero).ElementAtOrDefault(n-1);
            return i==null?null:i.click;
        }
        Item Hit(Point p){return list.FirstOrDefault(i=>i.box.Contains(p));}
        public int Center(int screenX){
            var item=list.FirstOrDefault(i=>i.box.Left<=screenX-view.Left&&i.box.Right>screenX-view.Left);
            return view.Left+(item==null?view.Width/2:item.box.Left+item.box.Width/2);
        }
        void Locate(int x,int y){
            if(smoke)x=-30000;
            else x=Math.Max(area.Left,Math.Min(area.Right-view.Width,x));
            var point=new Point(x,Math.Max(area.Top,Math.Min(area.Bottom-view.Height,y)));
            if(view.Location!=point){view.Location=point;if(glass!=null)glass.Location=point;}
        }
        public Rectangle Position(int offset){
            // A taskbar restore is asynchronous. Re-read the native work area
            // instead of freezing the old Explorer inset at Apply time.
            if(!smoke&&!d.replaceBar){
                var info=new MonitorData{size=Marshal.SizeOf(typeof(MonitorData))};
                if(GetMonitorInfo(MonitorFromWindow(view.Handle,0),ref info)&&info.bounds.left==display.Bounds.Left&&info.bounds.top==display.Bounds.Top)
                    area=Rectangle.FromLTRB(info.work.left,info.work.top,info.work.right,info.work.bottom);
            }
            int[] pos;
            bool saved=d.opt.positions.TryGetValue(key,out pos)&&pos!=null&&pos.Length>=2;
            int left=area.Left+(saved?pos[0]:offset);
            int y=saved?area.Top+pos[1]:d.opt.top?area.Top:area.Bottom-view.Height;
            if(saved&&pos.Length>=4&&pos[2]-pos[1]-pos[3]<=Px(10))
                y=area.Bottom-view.Height-Math.Max(0,pos[2]-pos[1]-pos[3]);
            return Inside(area,new Rectangle(left,y,width,view.Height));
        }
        public void Target(Point pt){
            destination=pt.X;goalY=pt.Y;
            if(glass!=null&&glass.Location!=view.Location)glass.Location=view.Location;
            if(!placed){Locate(destination,goalY);placed=true;}
            else if(destination!=view.Left||view.Top!=goalY)motion.Start();
        }
        int DragX(Item i,int x){
            int min=pad+Px(2),max=Math.Max(min,view.Width-min-i.box.Width);
            return Math.Max(min,Math.Min(max,x-i.box.Width/2));
        }
        void BeginHold(bool captured,bool down){
            if(!captured||drag||!down)return;
            movingStrip=drag=true;arrange=false;
            origin=Cursor.Position;anchor=view.Location;
            velocity=2.4f;view.Cursor=Cursors.SizeAll;
            d.ClosePopup();motion.Start();
        }
        public void CheckDrag(){
            var i=list[1];pressed=i;arrange=drag=true;
            BeginHold(true,true);
            if(!arrange||movingStrip||hold.Interval!=2000)Environment.Exit(12);
            foreach(int x in new[]{-3000,0,view.Width/2,view.Width+3000}){
                mouse=new Point(x,-300);
                int start=DragX(i,x);
                if(start<pad||start+i.box.Width>view.Width-pad)Environment.Exit(6);
                Paint();
            }
            drag=false;BeginHold(false,true);BeginHold(true,false);
            if(drag)Environment.Exit(13);
            BeginHold(true,true);
            if(!drag||!movingStrip||arrange)Environment.Exit(14);
            Paint();view.Cursor=Cursors.Default;
            pressed=null;movingStrip=arrange=drag=false;
        }
        public void Badges(Dictionary<string,int> data){
            if(part!=1)return;
            foreach(var i in list.Where(x=>x.hwnd!=IntPtr.Zero)){
                int n=Unread(i.label,i.app,data);if(n>=0&&i.UpdateCount(n))motion.Start();
            }
        }
        public void Update(List<KeyValuePair<IntPtr,string>> windows,int reserved){
            if(drag||pressed!=null||(part==0&&placed))return;
            var old=list;list=new List<Item>();
            int x=pad+Px(5);
            bool changed=false;
            Action<string,string,int,IntPtr,string> add=(name,mark,w,h,label)=>{
                var i=old.Find(z=>z.hwnd==h&&z.app==name);
                if(i==null){
                    i=new Item{app=name,hwnd=h,scale=placed?0:1,left=x};
                    if(h!=IntPtr.Zero)i.image=smoke?SampleIcon(h.ToInt32()):WindowIcon(h);
                    var captured=i;
                    i.click=()=>{if(h!=IntPtr.Zero){d.expanded=null;captured.flash=false;ToggleWindow(h);motion.Start();}
                        else if(name=="pins")d.ExpandPins(view);else d.Choose(name,view,more);};
                    changed=true;
                }else old.Remove(i);
                if(i.label!=label||i.mark!=mark||i.box.Left!=x)changed=true;
                i.label=label;i.mark=mark;i.box=new Rectangle(x,pad,w,height);x+=w;
                if(h!=IntPtr.Zero){
                    int n=Unread(label,name,d.counts);if(n>=0)changed|=i.UpdateCount(n);
                }
                list.Add(i);
            };
            if(part==0)add("start","\uE80A",slot,IntPtr.Zero,"");
            if(part==1){
                int room=area.Width-reserved-2*pad-Px(10);
                var pins=d.expanded==view?d.apps.Where(a=>d.opt.pins.Contains(a.id)).OrderBy(a=>d.opt.pins.IndexOf(a.id)).ToList():new List<AppEntry>();
                int max=Math.Max(1,Math.Min(9,room/slot-4));
                bool paged=pins.Count>max;
                if(d.expanded==view&&d.pinPage*max>=pins.Count)d.pinPage=0;
                var shown=pins.Skip(d.pinPage*max).Take(max).ToList();
                int extra=shown.Count+(paged?1:0)+(d.expanded==view&&pins.Count==0?1:0);
                int n=Capacity(room-slot*extra,slot,d.opt.limited,windows.Count);
                int visible=Math.Min(n,windows.Count);
                for(int j=0;j<=visible;j++){
                    if(j==Math.Max(0,Math.Min(d.opt.pinIndex,visible))){
                        add("pins",d.expanded==view?"\uE77A":"\uE718",slot,IntPtr.Zero,"");
                        foreach(var entry in shown){
                            var a=entry;add("pin:"+a.id,null,slot,IntPtr.Zero,a.title);
                            var icon=list.Last();
                            if(icon.image==null)icon.image=smoke?SampleIcon(1):AppImage(a);
                            icon.click=()=>{d.expanded=null;d.Launch(a);d.RefreshWindows();};
                        }
                        if(paged){
                            add("allpins","\uE76C",slot,IntPtr.Zero,"");
                            list.Last().click=()=>{d.pinPage=(d.pinPage+1)%((pins.Count+max-1)/max);d.RefreshWindows();};
                        }else if(d.expanded==view&&pins.Count==0){
                            add("addpin","\uE710",slot,IntPtr.Zero,"");
                            list.Last().click=()=>{d.expanded=null;d.RefreshWindows();d.Catalogue(view,false);};
                        }
                    }
                    if(j<visible){
                        var pair=windows[j];add(d.AppNameSafe(pair.Key),null,slot,pair.Key,pair.Value);
                    }
                }
                more=windows.Skip(n).ToList();
                if(more.Count>0)add("more",null,Math.Max(slot,Px(40)),IntPtr.Zero,"+"+more.Count);
            }
            if(part==2){
                foreach(var id in d.opt.buttons){
                    string mark=id=="monitor"?"\uE9D9":id=="tray"?"\uE70E":id=="settings"?"\uE713":null;
                    int w=Math.Max(Px(40),height-Px(4));string label="";
                    if(id=="quick"){
                        mark=d.StatusIcons();w=Px(12+mark.Length*25);label=d.BatteryKey();
                        if(d.opt.battery&&d.HasBattery())w+=Px(d.opt.percent?54:31);
                    }
                    if(id=="clock"){
                        label=DateTime.Now.ToString(d.opt.clock);
                        w=TextRenderer.MeasureText(label.Replace('1','8'),ClockFont()).Width+Px(13);
                    }
                    add(id,mark,w,IntPtr.Zero,label);
                }
            }
            foreach(var i in old){i.exiting=true;gone.Add(i);changed=true;}
            width=x+pad+Px(5);
            var active=GetForegroundWindow();
            if(part==1&&focus!=active){focus=active;foreach(var item in list)if(item.hwnd==active)item.flash=false;changed=true;}
            if(!placed)Resize(width);
            if(changed)motion.Start();
        }
        Font ClockFont(){return cachedClock??(cachedClock=new Font(d.opt.font,Px(d.opt.clockSize),FontStyle.Regular,GraphicsUnit.Pixel));}
        Rectangle Body(){return new Rectangle(pad,pad,view.Width-2*pad,height);}
        void Resize(int w){
            view.Size=new Size(w,height+pad*2);
            if(glass!=null){glass.Bounds=view.Bounds;glass.Shape(Body());}
        }
        void Animate(){
            bool again=false;
            if(!drag&&view.Top!=goalY&&!smoke){int dy=goalY-view.Top;Locate(view.Left,view.Top+Math.Sign(dy)*Math.Min(Math.Abs(dy),1+(int)(.3*Math.Abs(dy))));again=true;}
            if(!drag&&view.Left!=destination&&!smoke){
                int dx=destination-view.Left;
                Locate(view.Left+Math.Sign(dx)*Math.Min(Math.Abs(dx),1+(int)(.26*Math.Abs(dx))),view.Top);again=true;
            }
            velocity=(velocity-squash*.24f)*.68f;squash=Math.Max(-3,Math.Min(3,squash+velocity));
            if(Math.Abs(squash)+Math.Abs(velocity)>.05)again=true;else squash=velocity=0;
            if(view.Width!=width){
                int dw=width-view.Width;
                Resize(view.Width+Math.Sign(dw)*Math.Min(Math.Abs(dw),1+(int)(.22*Math.Abs(dw))));again=true;
            }
            foreach(var i in list.Concat(gone)){
                float target=i.exiting?0:1;
                i.speed=(i.speed+(target-i.scale)*.18f)*.7f;i.scale+=i.speed;
                if(Math.Abs(i.scale-target)<.009&&Math.Abs(i.speed)<.009){i.speed=0;i.scale=target;}else again=true;
                float goal=i==hot?1:0;
                i.hoverSpeed=(i.hoverSpeed+(goal-i.hover)*.30f)*.66f;
                i.hover=Math.Max(-.08f,Math.Min(1.18f,i.hover+i.hoverSpeed));
                if(Math.Abs(goal-i.hover)+Math.Abs(i.hoverSpeed)<.02){i.hover=goal;i.hoverSpeed=0;}else again=true;
                i.left+=(i.box.Left-i.left)*.3f;if(Math.Abs(i.box.Left-i.left)<.5)i.left=i.box.Left;else again=true;
            }
            gone.RemoveAll(i=>{if(i.scale!=0)return false;i.Dispose();return true;});
            Paint();if(!again)motion.Stop();
        }
        void Paint(){
            using(var g=buffer.Begin(view.Width,view.Height))
            using(var ink=new SolidBrush(d.opt.light?Rgb(0x17171a):Color.White))
            using(var format=new StringFormat{Alignment=StringAlignment.Center,LineAlignment=StringAlignment.Center,FormatFlags=StringFormatFlags.NoWrap}){
                g.SmoothingMode=SmoothingMode.AntiAlias;g.InterpolationMode=InterpolationMode.HighQualityBicubic;
                g.TextRenderingHint=System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
                var body=Body();
                if(Math.Abs(squash)>.01){
                    g.TranslateTransform(body.Width/2f+pad,body.Height/2f+pad);
                    g.ScaleTransform(1-squash*2/body.Width,1+squash/height);
                    g.TranslateTransform(-body.Width/2f-pad,-body.Height/2f-pad);
                }
                d.ClearGlass(g,body,d.opt.light,glass!=null,dpi/96f);
                if(movingStrip)using(var outline=Round(Rectangle.Inflate(body,-2,-2),body.Height/2))
                    using(var pen=new Pen(d.accent,Px(2)))g.DrawPath(pen,outline);
                if(body.Contains(mouse))d.Lens(g,Rectangle.Inflate(body,-1,-1),d.opt.light,false,1,mouse.X,mouse.Y,dpi/96f);
                using(var clip=Round(body,body.Height/2))g.SetClip(clip);
                var drawn=gone.Concat(list);
                if(drag&&arrange)drawn=drawn.OrderBy(i=>i==pressed?1:0);
                foreach(var i in drawn){
                    if(i.scale<=0)continue;
                    var b=i.box;b.X=(int)i.left;
                    bool held=arrange&&drag&&pressed==i;
                    if(held){
                        b.X=DragX(i,mouse.X);
                        int pull=mouse.Y-(b.Top+b.Height/2);
                        b.Y+=(int)(Math.Tanh(pull/26.0)*Px(4));
                        using(var lift=Round(Rectangle.Inflate(b,0,-Px(3)),b.Width/2))
                        using(var back=new SolidBrush(Color.FromArgb(220,d.tile)))g.FillPath(back,lift);
                    }
                    bool active=i.hwnd!=IntPtr.Zero&&i.hwnd==focus;
                    if(i.flash||active||hot==i){
                        var r=Rectangle.Inflate(b,-Px(1),-Px(2));
                        if(i.app!="quick"&&i.app!="clock"&&r.Width!=r.Height){
                            int side=Math.Min(r.Width,r.Height);
                            r=new Rectangle(r.X+(r.Width-side)/2,r.Y+(r.Height-side)/2,side,side);
                        }
                        using(var path=Round(r,Math.Min(r.Height,r.Width)/2))
                        using(var brush=new SolidBrush(i.flash?Color.FromArgb(108,255,60,60):Color.FromArgb(40,ink.Color)))g.FillPath(brush,path);
                    }
                    if(i.app=="start"){WindowsLogo(g,b,Math.Min(size,Px(26))+ (int)(i.hover*Px(3)));continue;}
                    if(i.image!=null){
                        int s=Math.Max(1,(int)((size+Px(6)*i.hover)*i.scale));
                        int y=b.Top+(b.Height-s)/2-(int)(Px(2)*i.hover)-(int)(Math.Max(0,i.scale-1)*size*1.6);
                        int stretch=held?(int)(Px(4)*Math.Tanh(Math.Abs(mouse.X-b.Left-b.Width/2)/32.0)):0;
                        g.DrawImage(i.image,b.Left+(b.Width-s-stretch)/2,y+stretch/2,s+stretch,s-stretch);
                        if(i.count>0&&!i.exiting)DrawBadge(g,b,i.count,dpi);
                        if(active)using(var brush=new SolidBrush(d.accent))g.FillEllipse(brush,b.Left+b.Width/2-Px(3),b.Bottom-Px(5),Px(6),Px(3));
                    }else{
                        if(i.app=="quick"){
                            using(var font=new Font("Segoe MDL2 Assets",Px(16),GraphicsUnit.Pixel))
                            using(var shadow=new SolidBrush(Color.FromArgb(122,d.opt.light?Color.White:Color.Black))){
                                for(int n=0;n<i.mark.Length;n++){
                                    var cell=new Rectangle(b.Left+Px(6+25*n),b.Top,Px(25),height);
                                    var shade=cell;shade.Y++;
                                    g.DrawString(i.mark[n].ToString(),font,shadow,shade,format);
                                    g.DrawString(i.mark[n].ToString(),font,ink,cell,format);
                                }
                            }
                            if(d.opt.battery&&d.HasBattery()){
                                int bw=Px(d.opt.percent?46:23);
                                d.DrawBattery(g,new Rectangle(b.Right-bw-Px(10),b.Top+(height-Px(17))/2,bw,Px(17)),ink.Color,d.opt.percent);
                            }
                            continue;
                        }
                        using(var glyphFont=i.app=="clock"?null:new Font(i.mark==null?"Segoe UI":"Segoe MDL2 Assets",Px(i.mark==null?13:16)+i.hover*Px(3),GraphicsUnit.Pixel))
                        using(var shadow=new SolidBrush(Color.FromArgb(110,d.opt.light?Color.White:Color.Black)))
                        using(var brush=new SolidBrush(i.app=="clock"&&d.opt.ink.Length==7?ColorTranslator.FromHtml(d.opt.ink):ink.Color)){
                            var font=glyphFont??ClockFont();var r=b;r.Y+=1;g.DrawString(i.mark??i.label,font,shadow,r,format);
                            g.DrawString(i.mark??i.label,font,brush,b,format);
                        }
                    }
                }
                buffer.Show(view,g);
            }
        }
    }
}
