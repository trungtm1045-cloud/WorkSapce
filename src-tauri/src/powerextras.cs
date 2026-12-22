namespace WorkSpace {
using System.IO;
using System.Diagnostics;
using System.Text.RegularExpressions;

public partial class PowerTools {
    [DllImport("kernel32.dll")] static extern uint SetThreadExecutionState(uint flags);
    [DllImport(User)] static extern uint GetClipboardSequenceNumber();
    [DllImport(User,CharSet=CharSet.Unicode)] static extern int GetClassName(IntPtr hwnd,StringBuilder name,int length);
    readonly Timer polling=new Timer{Interval=400};
    readonly List<Clip> history=new List<Clip>();
    readonly List<Form> floating=new List<Form>();
    DateTime awakeUntil;
    bool awake;
    uint sequence;
    FileSystemWatcher watcher;
    readonly Timer debounce=new Timer{Interval=1200};
    class Prefix {
        public Dictionary<int,Prefix> children=new Dictionary<int,Prefix>();
        public string replacement;
        public int length;
    }
    volatile Prefix prefixes;
    Prefix current,previousRoot;
    IntPtr typingWindow;
    int lastInput;
    void BuildPrefixes(){
        prefixes=null;
        if(!EnabledAt(19)||!config.expand)return;
        var root=new Prefix();
        foreach(string line in config.snippets.Split('\n')){
            int pos=line.IndexOf('=');
            if(pos<1||pos>32||pos==line.Length-1)continue;
            var key=line.Substring(0,pos).Trim().ToUpperInvariant();
            if(!Regex.IsMatch(key,"^[A-Z0-9]+$"))continue;
            var cursor=root;
            foreach(char letter in key){
                if(!cursor.children.ContainsKey(letter))cursor.children.Add(letter,new Prefix());
                cursor=cursor.children[letter];
            }
            cursor.length=key.Length;
            cursor.replacement=line.Substring(pos+1).Replace("\\n","\r\n");
        }
        prefixes=root;
    }
    // Retain only a position in the configured prefix tree. Tab commits a match.
    bool ExpandSnippet(int key,int mods){
        var root=prefixes;
        if(root==null)return false;
        var window=GetForegroundWindow();
        if(window!=typingWindow||root!=previousRoot||unchecked((uint)(Environment.TickCount-lastInput))>1800)current=root;
        previousRoot=root;typingWindow=window;lastInput=Environment.TickCount;
        if(mods==0&&key==9&&current!=null&&current.replacement!=null){
            var match=current;current=root;
            BeginInvoke(new Action(delegate{
                if(window!=GetForegroundWindow())return;
                Guard(delegate{
                    Clipboard.SetText(match.replacement);
                    for(int n=0;n<match.length;n++){Send(8,false);Send(8,true);}
                    Send(17,false);Send(86,false);Send(86,true);Send(17,true);
                });
            }));
            return true;
        }
        if(mods!=0||key<48||key>90){current=root;return false;}
        if(current!=null)current.children.TryGetValue(key,out current);
        return false;
    }
    class Clip {
        public string text;
        public Image image;
        public bool pinned;
        public override string ToString(){
            return (pinned?"★ ":"")+(text==null?"Image "+image.Width+" × "+image.Height:text.Replace("\r"," ").Replace("\n"," "));
        }
    }
    bool EnabledAt(int i){return config.tools.Length>i&&config.tools[i].on&&config.tools[i].action==0;}
    static bool ExplorerActive(){
        var s=new StringBuilder(128);GetClassName(GetForegroundWindow(),s,128);
        var gui=new GuiInfo{size=Marshal.SizeOf(typeof(GuiInfo))};
        if(GetGUIThreadInfo(0,ref gui)&&gui.caret!=IntPtr.Zero)return false;
        return s.ToString()=="CabinetWClass"||s.ToString()=="ExploreWClass";
    }
    [StructLayout(LayoutKind.Sequential)]
    struct GuiInfo {
        public int size,flags;
        public IntPtr active,focus,capture,menu,move,caret;
        public RECT caretRect;
    }
    [DllImport(User)] static extern bool GetGUIThreadInfo(uint thread,ref GuiInfo info);
    void ConfigureExtras(){
        BuildPrefixes();
        polling.Tick-=Poll;polling.Tick+=Poll;
        if(!EnabledAt(8)){
            foreach(var item in history)if(item.image!=null)item.image.Dispose();
            history.Clear();sequence=GetClipboardSequenceNumber();
        }
        if(!EnabledAt(13)&&awake)KeepAwake(false);
        if(EnabledAt(8)||awake)polling.Start();else polling.Stop();
        if(!EnabledAt(22)&&watcher!=null){watcher.Dispose();watcher=null;debounce.Stop();}
        foreach(var form in floating.ToArray())if(!EnabledAt((int)form.Tag))form.Close();
        if(config.launch>=7&&config.launch<=27&&EnabledAt(config.launch==27?7:config.launch)){
            int index=config.launch;config.launch=-1;
            BeginInvoke(new Action(delegate{LaunchExtra(index);}));
        }
    }
    void StopExtras(){
        debounce.Dispose();
        polling.Dispose();
        if(awake)KeepAwake(false);
        if(watcher!=null)watcher.Dispose();
        foreach(var f in floating.ToArray())f.Close();
        foreach(var item in history)if(item.image!=null)item.image.Dispose();
    }
    void Poll(object sender,EventArgs args){
        if(awake&&DateTime.Now>=awakeUntil)KeepAwake(false);
        if(!EnabledAt(8))return;
        var id=GetClipboardSequenceNumber();if(sequence==id)return;
        try{
            Clip item=new Clip();
            if(Clipboard.ContainsText())item.text=Clipboard.GetText();
            else if(Clipboard.ContainsImage())item.image=Clipboard.GetImage();
            sequence=id;
            if(item.text==null&&item.image==null)return;
            if(item.text!=null&&history.Any(x=>x.text==item.text))return;
            history.Insert(0,item);
            while(history.Count>config.history){
                int n=history.FindLastIndex(x=>!x.pinned);if(n<0)break;
                if(history[n].image!=null)history[n].image.Dispose();history.RemoveAt(n);
            }
        }catch(ExternalException){}
    }
    void KeepAwake(bool on){
        SetThreadExecutionState(on?0x80000003u:0x80000000u);
        awake=on;
        if(on){awakeUntil=DateTime.Now.AddMinutes(config.minutes);polling.Start();}
    }
    static void Warn(Exception ex){MessageBox.Show(ex.Message,"WorkSpace",MessageBoxButtons.OK,MessageBoxIcon.Warning);}
    static void Guard(Action fn){try{fn();}catch(Exception e){Warn(e);}}
    void LaunchExtra(int i){Guard(delegate{RunExtra(i);});}
    void RunExtra(int i){
        switch(i){
            case 27:
                using(var picker=new OpenFileDialog{InitialDirectory=Environment.GetFolderPath(Environment.SpecialFolder.CommonPrograms),Title="Apps & files"}){
                    if(picker.ShowDialog()==DialogResult.OK)Process.Start(picker.FileName);
                }
                break;
            case 7:Console.WriteLine("launcher");break;
            case 8:Clips();break;
            case 9:case 10:case 26:
                if(i==26&&recording!=null){recording.Close();return;}
                var surface=new CanvasTool(4,config);
                overlay=surface;
                surface.Selected=delegate(Rectangle r,Bitmap bitmap){
                    Guard(delegate{
                        if(i==9)ReadText(bitmap);
                        else if(i==10)Lens(r,false);
                        else Record(r);
                    });
                };
                surface.FormClosed+=delegate{overlay=null;};surface.Show();surface.Activate();break;
            case 11:Lens(new Rectangle(0,0,380,240),true);break;
            case 12:
                overlay=new CanvasTool(12,config);
                overlay.FormClosed+=delegate{overlay=null;};overlay.Show();overlay.Activate();break;
            case 13:
                KeepAwake(!awake);
                MessageBox.Show(awake?"Awake until "+awakeUntil.ToShortTimeString():"Awake stopped","WorkSpace");break;
            case 14:
                var path=new[]{Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)}
                    .Select(d=>Path.Combine(d,"PowerToys","PowerToys.exe")).FirstOrDefault(File.Exists);
                if(path==null)throw new Exception("Install Microsoft PowerToys to pair computers.");
                Process.Start(path,"--open-settings=MouseWithoutBorders");break;
            case 15:Arrange();break;
            case 16:Preview();break;
            case 17:Console.WriteLine("ports");break;
            case 18:PasteMenu();break;
            case 19:Snippets();break;
            case 20:OpenLocal();break;
            case 21:Process.Start(Path.Combine(Environment.SystemDirectory,"rundll32.exe"),"sysdm.cpl,EditEnvironmentVariables");break;
            case 22:Watch();break;
            case 23:if(String.IsNullOrWhiteSpace(config.logFile))Console.WriteLine("logs");else TailLog();break;
            case 24:Rename();break;
            case 25:
                if(config.launchFromSelection)SelectedText();
                else Translate();
                break;
        }
    }
    Form Popup(int i,string title,int width,int height){
        var area=Screen.FromPoint(Cursor.Position).WorkingArea;
        var f=new Form{Text=title,Tag=i,TopMost=true,KeyPreview=true,StartPosition=FormStartPosition.Manual,
            Font=new Font("Segoe UI",10),BackColor=Color.FromArgb(32,37,46),ForeColor=Color.White,
            Bounds=new Rectangle(area.X+(area.Width-width)/2,area.Y+(area.Height-height)/2,width,height)};
        f.KeyDown+=delegate(object s,KeyEventArgs e){if(e.KeyCode==Keys.Escape)f.Close();};
        floating.Add(f);f.FormClosed+=delegate{floating.Remove(f);};
        return f;
    }
    static Button Option(Control parent,string title,Action fn){
        var b=new Button{AutoSize=true,Text=title,FlatStyle=FlatStyle.Flat,Margin=new Padding(4)};
        b.Click+=delegate{Guard(fn);};parent.Controls.Add(b);return b;
    }
    void Clips(){
        Poll(null,null);
        var f=Popup(8,"Clipboard Manager",620,440);
        var input=new TextBox{Dock=DockStyle.Top};
        var items=new ListBox{Dock=DockStyle.Fill,HorizontalScrollbar=true};
        var actions=new FlowLayoutPanel{Dock=DockStyle.Bottom,Height=48};
        Action refresh=delegate{
            items.Items.Clear();
            foreach(var clip in history.OrderByDescending(x=>x.pinned))
                if(clip.ToString().IndexOf(input.Text,StringComparison.OrdinalIgnoreCase)>=0)items.Items.Add(clip);
            if(items.Items.Count>0)items.SelectedIndex=0;
        };
        Action copy=delegate{
            var entry=items.SelectedItem as Clip;if(entry==null||!history.Contains(entry))return;
            if(entry.image!=null)Clipboard.SetImage(entry.image);else Clipboard.SetText(entry.text);
            f.Close();
        };
        Option(actions,"Copy",copy);
        Option(actions,"Pin / unpin",delegate{var c=items.SelectedItem as Clip;if(c!=null)c.pinned=!c.pinned;refresh();});
        Option(actions,"Delete",delegate{var c=items.SelectedItem as Clip;if(c!=null&&history.Remove(c)&&c.image!=null)c.image.Dispose();refresh();});
        Option(actions,"Refresh",refresh);
        items.DoubleClick+=delegate{Guard(copy);};input.TextChanged+=delegate{refresh();};
        f.Controls.AddRange(new Control[]{items,input,actions});refresh();f.Show();input.Focus();
    }
    void Lens(Rectangle r,bool zoom){
        int id=zoom?11:10;
        var f=Popup(id,zoom?"Zoom ×"+config.zoom:"Crop & Lock",Math.Min(850,r.Width+16),Math.Min(580,r.Height+40));
        var box=new PictureBox{Dock=DockStyle.Fill,SizeMode=PictureBoxSizeMode.Zoom};
        f.Controls.Add(box);
        if(!zoom){
            var screen=Screen.FromRectangle(r).WorkingArea;
            f.Left=r.Right+f.Width<screen.Right?r.Right:Math.Max(screen.Left,r.Left-f.Width);
            f.Top=screen.Top;
        }
        var timer=new Timer{Interval=60};
        timer.Tick+=delegate{
            if(zoom){
                var p=Cursor.Position;
                r=new Rectangle(p.X-190/config.zoom,p.Y-120/config.zoom,380/config.zoom,240/config.zoom);
            }
            try{
                using(var g=Graphics.FromImage(box.Image))g.CopyFromScreen(r.Location,Point.Empty,r.Size);
                box.Invalidate();
            }catch(System.ComponentModel.Win32Exception){}
        };
        box.Image=new Bitmap(zoom?380/config.zoom:r.Width,zoom?240/config.zoom:r.Height);
        f.FormClosed+=delegate{timer.Dispose();box.Image.Dispose();};
        f.Show();timer.Start();
    }
    readonly Dictionary<IntPtr,Rectangle> layout=new Dictionary<IntPtr,Rectangle>();
    void Arrange(){
        var h=GetForegroundWindow();var s=Screen.FromHandle(h).WorkingArea;
        var f=Popup(15,"Window Layout",500,165);
        var actions=new FlowLayoutPanel{Dock=DockStyle.Fill,Padding=new Padding(8)};
        f.Controls.Add(actions);
        Action<IntPtr,Rectangle> move=delegate(IntPtr window,Rectangle r){
            if(IsZoomed(window))ShowWindowAsync(window,9);
            SetWindowPos(window,IntPtr.Zero,r.X,r.Y,r.Width,r.Height,20);
        };
        foreach(var n in new[]{2,3}){
            for(int j=0;j<n;j++){
                int x=s.X+j*s.Width/n;
                var bounds=new Rectangle(x,s.Y,s.Width/n,s.Height);
                Option(actions,(j+1)+" / "+n,delegate{f.Close();move(h,bounds);});
            }
        }
        Option(actions,"Save layout",delegate{
            layout.Clear();
            EnumWindows(delegate(IntPtr w,IntPtr ignored){
                RECT r;
                if(w!=f.Handle&&IsWindowVisible(w)&&!IsIconic(w)&&GetWindow(w,4)==IntPtr.Zero&&(GetWindowLong(w,-20)&0x80)==0&&GetWindowRect(w,out r)){
                    var title=new StringBuilder(64);
                    if(GetWindowText(w,title,64)>0&&title.ToString()!="Program Manager")layout[w]=Rectangle.FromLTRB(r.l,r.t,r.r,r.b);
                }
                return true;
            },IntPtr.Zero);f.Close();
        });
        Option(actions,"Restore "+layout.Count,delegate{f.Close();foreach(var pair in layout)if(IsWindowVisible(pair.Key))move(pair.Key,pair.Value);});
        f.Show();
    }
    void Preview(){
        string path=null;
        if(ExplorerActive()){
            dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("Shell.Application"));
            foreach(dynamic w in shell.Windows()){
                if((long)w.HWND!=GetForegroundWindow().ToInt64())continue;
                dynamic files=w.Document.SelectedItems();if(files.Count>0)path=files.Item(0).Path;
            }
        }else using(var picker=new OpenFileDialog()){if(picker.ShowDialog()==DialogResult.OK)path=picker.FileName;}
        if(!File.Exists(path))return;
        var f=Popup(16,Path.GetFileName(path),820,570);
        string ext=Path.GetExtension(path).ToLowerInvariant();
        if(new[]{".jpg",".png",".gif",".bmp",".jpeg"}.Contains(ext)){
            using(var src=Image.FromFile(path)){
                var box=new PictureBox{Image=new Bitmap(src),Dock=DockStyle.Fill,SizeMode=PictureBoxSizeMode.Zoom};
                f.Controls.Add(box);f.FormClosed+=delegate{box.Image.Dispose();};
            }
        }else if(ext==".pdf"){f.Dispose();floating.Remove(f);Process.Start(path);return;}
        else{
            using(var reader=File.OpenText(path)){
                var buffer=new char[262144];int length=reader.ReadBlock(buffer,0,buffer.Length);
                f.Controls.Add(new TextBox{Dock=DockStyle.Fill,ReadOnly=true,Multiline=true,ScrollBars=ScrollBars.Both,
                    WordWrap=false,Font=new Font("Consolas",10),Text=new string(buffer,0,length)});
            }
        }
        f.Show();
    }

    static void Paste(string value){
        Clipboard.SetText(value);
        Send(17,false);Send(86,false);Send(86,true);Send(17,true);
    }
    void PickText(int index,string title,Dictionary<string,string> data){
        var original=GetForegroundWindow();
        var f=Popup(index,title,490,340);
        var filter=new TextBox{Dock=DockStyle.Top};
        var items=new ListBox{Dock=DockStyle.Fill};
        Action update=delegate{
            items.Items.Clear();
            foreach(var key in data.Keys)if(key.IndexOf(filter.Text,StringComparison.OrdinalIgnoreCase)>=0)items.Items.Add(key);
            if(items.Items.Count>0)items.SelectedIndex=0;
        };
        Action select=delegate{
            var key=items.SelectedItem as string;
            if(key==null)return;
            string value=data[key];
            f.Close();
            if(SetForegroundWindow(original))Paste(value);else Clipboard.SetText(value);
        };
        filter.TextChanged+=delegate{update();};
        items.DoubleClick+=delegate{Guard(select);};
        f.KeyDown+=delegate(object sender,KeyEventArgs e){
            if(e.KeyCode==Keys.Enter){e.SuppressKeyPress=true;Guard(select);}
            if(filter.Focused&&e.KeyCode==Keys.Down)items.Focus();
        };
        f.Controls.Add(items);f.Controls.Add(filter);
        update();f.Show();filter.Focus();
    }
    void PasteMenu(){
        string value=Clipboard.GetText();if(value.Length==0)throw new Exception("Copy text first.");
        var json=new JavaScriptSerializer();
        var formats=new Dictionary<string,string>{
            {"Plain text",value},{"Base64",Convert.ToBase64String(Encoding.UTF8.GetBytes(value))},
            {"Escape string",json.Serialize(value)},{"SQL string","'"+value.Replace("'","''")+"'"},
            {"URL encoding",Uri.EscapeDataString(value)}
        };
        try{formats["JSON"]=json.Serialize(json.DeserializeObject(value));}catch(ArgumentException){}catch(InvalidOperationException){}
        try{formats["Decode Base64"]=Encoding.UTF8.GetString(Convert.FromBase64String(value));}catch(FormatException){}
        PickText(18,"Smart Paste",formats);
    }
    void Snippets(){
        var map=new Dictionary<string,string>();
        foreach(var line in config.snippets.Split('\n')){
            int n=line.IndexOf('=');
            if(n>0&&n<line.Length-1)map[line.Substring(0,n).Trim()]=line.Substring(n+1).Replace("\\n","\r\n");
        }
        if(map.Count==0)throw new Exception("Add snippets in Support > PowerToy.");
        PickText(19,"Quick Snippets",map);
    }
    void OpenLocal(){
        Uri url;
        if(!Uri.TryCreate(config.url,UriKind.Absolute,out url)||!(url.Scheme=="http"||url.Scheme=="https"))
            throw new Exception("Enter an HTTP or HTTPS address.");
        var f=Popup(20,"Localhost Manager",500,170);
        var actions=new FlowLayoutPanel{Dock=DockStyle.Fill,Padding=new Padding(10)};
        f.Controls.Add(actions);
        Option(actions,"Open",delegate{Process.Start(url.AbsoluteUri);});
        Option(actions,"Swagger",delegate{Process.Start(new Uri(url,"/swagger").AbsoluteUri);});
        Option(actions,"Edit hosts",delegate{
            Process.Start(new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,"notepad.exe"),
                Path.Combine(Environment.SystemDirectory,@"drivers\etc\hosts")){UseShellExecute=true,Verb="runas"});
        });
        f.Show();
    }
    void TailLog(){
        string file=config.logFile;
        if(!File.Exists(file))throw new FileNotFoundException(file);
        var f=Popup(23,"Log Viewer - "+Path.GetFileName(file),820,510);
        var input=new TextBox{Dock=DockStyle.Top};
        var output=new RichTextBox{Dock=DockStyle.Fill,ReadOnly=true,WordWrap=false,DetectUrls=false,
            Font=new Font("Consolas",10),BackColor=f.BackColor,ForeColor=Color.White};
        var label=new Label{Dock=DockStyle.Top,Height=24,Text="Filter (regex)"};
        f.Controls.AddRange(new Control[]{output,input,label});
        var timer=new Timer{Interval=900};
        DateTime stamp=DateTime.MinValue;
        Action refresh=delegate{
            try{
                var latest=File.GetLastWriteTimeUtc(file);
                if(latest==stamp)return;
                var filter=new Regex(input.Text,RegexOptions.IgnoreCase,TimeSpan.FromMilliseconds(50));
                string text;
                using(var stream=new FileStream(file,FileMode.Open,FileAccess.Read,FileShare.ReadWrite|FileShare.Delete)){
                    if(stream.Length>262144)stream.Seek(-262144,SeekOrigin.End);
                    using(var reader=new StreamReader(stream))text=reader.ReadToEnd();
                }
                stamp=latest;label.Text="Filter (regex)";
                var lines=text.Split('\n');
                output.Clear();
                foreach(string line in lines.Skip(Math.Max(0,lines.Length-500))){
                    if(!filter.IsMatch(line))continue;
                    output.SelectionColor=Regex.IsMatch(line,"error|fail|fatal",RegexOptions.IgnoreCase)?Color.Salmon:Color.White;
                    output.AppendText(line+"\n");
                }
                output.ScrollToCaret();
            }catch(Exception ex){label.Text=ex.Message;}
        };
        input.TextChanged+=delegate{stamp=DateTime.MinValue;};
        timer.Tick+=delegate{refresh();};f.FormClosed+=delegate{timer.Dispose();};
        f.Show();refresh();timer.Start();
    }
    void Watch(){
        if(watcher!=null){watcher.Dispose();watcher=null;}
        var dir=config.watch;
        if(!Directory.Exists(dir))using(var picker=new FolderBrowserDialog()){
            if(picker.ShowDialog()!=DialogResult.OK)return;
            dir=picker.SelectedPath;
        }
        var f=Popup(22,"File Watcher - "+dir,740,420);
        var changes=new ListBox{Dock=DockStyle.Fill,HorizontalScrollbar=true};
        f.Controls.Add(changes);
        var active=new FileSystemWatcher(dir){IncludeSubdirectories=true,SynchronizingObject=f};
        watcher=active;
        debounce.Stop();
        EventHandler restart=delegate{
            debounce.Stop();
            if(active==watcher&&EnabledAt(22)&&config.restartId.Length>0)Console.WriteLine("restart-watch");
        };
        debounce.Tick+=restart;
        FileSystemEventHandler add=delegate(object sender,FileSystemEventArgs e){
            if(f.IsDisposed||active!=watcher||Regex.IsMatch(e.Name,@"(^|[\\/])(\.git|node_modules|bin|obj|target|dist|build|\.next)([\\/]|$)"))return;
            if(config.restartId.Length>0&&Regex.IsMatch(e.Name,@"\.(cs|go|rs|js|ts|tsx|jsx|py|java|vue|php)$",RegexOptions.IgnoreCase)){
                debounce.Stop();debounce.Start();
            }
            changes.Items.Insert(0,DateTime.Now.ToLongTimeString()+"  "+e.ChangeType+"  "+e.Name);
            if(changes.Items.Count>500)changes.Items.RemoveAt(500);
        };
        active.Created+=add;active.Deleted+=add;active.Changed+=add;active.Renamed+=delegate(object sender,RenamedEventArgs e){add(sender,e);};
        f.FormClosed+=delegate{debounce.Tick-=restart;active.Dispose();if(active==watcher){watcher=null;debounce.Stop();}};
        f.Show();active.EnableRaisingEvents=true;
    }
    void Rename(){
        using(var picker=new OpenFileDialog{Multiselect=true}){
            if(picker.ShowDialog()!=DialogResult.OK)return;
            var paths=picker.FileNames;
            var f=Popup(24,"Bulk Rename",740,470);
            var panel=new FlowLayoutPanel{Dock=DockStyle.Top,Height=80};
            var pattern=new TextBox{Text="^",Width=200};var change=new TextBox{Text="new_",Width=200};
            panel.Controls.AddRange(new Control[]{new Label{Text="Regex"},pattern,new Label{Text="Replace"},change});
            var list=new ListBox{Dock=DockStyle.Fill,HorizontalScrollbar=true};
            f.Controls.Add(list);f.Controls.Add(panel);
            var plan=new Dictionary<string,string>();
            var commit=Option(panel,"Apply",delegate{
                if(MessageBox.Show(f,"Rename "+plan.Count+" files?","Bulk Rename",MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
                var done=new Stack<KeyValuePair<string,string>>();
                try{foreach(var pair in plan){File.Move(pair.Key,pair.Value);done.Push(pair);}}
                catch(Exception error){
                    var failed=new List<string>();
                    foreach(var pair in done)try{File.Move(pair.Value,pair.Key);}catch{failed.Add(pair.Value);}
                    throw new IOException(error.Message+"\n"+String.Join("\n",failed));
                }
                f.Close();
            });
            Action preview=delegate{
                commit.Enabled=false;plan.Clear();list.Items.Clear();
                try{
                    var regex=new Regex(pattern.Text,RegexOptions.None,TimeSpan.FromMilliseconds(100));
                    var targets=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                    foreach(var path in paths){
                        var source=Path.GetFileName(path);var name=regex.Replace(source,change.Text);
                        if(name==source)continue;
                        if(name.Length==0||name.IndexOfAny(Path.GetInvalidFileNameChars())>=0||name.EndsWith(".")||name.EndsWith(" "))throw new IOException("Invalid name");
                        var dest=Path.Combine(Path.GetDirectoryName(path),name);
                        if(File.Exists(dest)||Directory.Exists(dest)||!targets.Add(dest))throw new IOException("Conflict: "+name);
                        list.Items.Add(source+"   →   "+name);plan.Add(path,dest);
                    }
                    commit.Enabled=plan.Count>0;
                }catch(Exception ex){list.Items.Add(ex.Message);}
            };
            pattern.TextChanged+=delegate{preview();};change.TextChanged+=delegate{preview();};
            preview();f.Show();
        }
    }
    void SelectedText(){
        var window=GetForegroundWindow();
        var timer=new Timer{Interval=40};
        int ticks=0;
        uint previous=0;
        bool sent=false;
        timer.Tick+=delegate{
            if(!EnabledAt(25)||window!=GetForegroundWindow()){timer.Dispose();return;}
            if(++ticks>40){timer.Dispose();Guard(Translate);return;}
            if(!sent){
                if(Mods()!=0)return;
                previous=GetClipboardSequenceNumber();
                Send(17,false);Send(67,false);Send(67,true);Send(17,true);
                sent=true;return;
            }
            if(previous==GetClipboardSequenceNumber())return;
            timer.Dispose();Guard(Translate);
        };
        timer.Start();
    }
    void Translate(){
        var f=Popup(25,"Quick Translate",520,310);
        var input=new TextBox{Multiline=true,ScrollBars=ScrollBars.Vertical,Dock=DockStyle.Fill,Text=Clipboard.GetText()};
        var actions=new FlowLayoutPanel{Dock=DockStyle.Bottom,Height=52};
        f.Controls.Add(input);f.Controls.Add(actions);
        Option(actions,"Open in Google Translate → "+config.target,delegate{
            if(input.TextLength>0)Process.Start("https://translate.google.com/?sl=auto&tl="+Uri.EscapeDataString(config.target)+"&text="+Uri.EscapeDataString(input.Text)+"&op=translate");
        });
        f.Show();
    }
    void ReadText(Bitmap bitmap){
        string tmp=Path.Combine(Path.GetTempPath(),Guid.NewGuid().ToString("N")+".png");
        bitmap.Save(tmp,System.Drawing.Imaging.ImageFormat.Png);
        var info=new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,@"WindowsPowerShell\v1.0\powershell.exe"),
            @"-NoProfile -NonInteractive -Command $ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null=[Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime]
$null=[Windows.Graphics.Imaging.BitmapDecoder,Windows.Graphics.Imaging,ContentType=WindowsRuntime]
$null=[Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime]
$wait=([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation" + (char)96 + @"1'})[0]
function AwaitResult($op,$type){$wait.MakeGenericMethod($type).Invoke($null,@($op)).GetAwaiter().GetResult()}
$file=AwaitResult ([Windows.Storage.StorageFile]::GetFileFromPathAsync($env:WS_OCR_PATH)) ([Windows.Storage.StorageFile])
$stream=AwaitResult ($file.OpenReadAsync()) ([Windows.Storage.Streams.IRandomAccessStreamWithContentType])
$decoder=AwaitResult ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
$image=AwaitResult ($decoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
$engine=[Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages()
$result=AwaitResult ($engine.RecognizeAsync($image)) ([Windows.Media.Ocr.OcrResult])
[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($result.Text))"){
            CreateNoWindow=true,UseShellExecute=false,RedirectStandardOutput=true
        };
        info.EnvironmentVariables["WS_OCR_PATH"]=tmp;
        try{
            using(var child=Process.Start(info)){
                string output=child.StandardOutput.ReadToEnd().Trim();child.WaitForExit();
                if(child.ExitCode!=0)throw new Exception("Windows OCR unavailable. Check installed language packs.");
                string value=Encoding.UTF8.GetString(Convert.FromBase64String(output));
                if(value.Length>0)Clipboard.SetText(value);
                MessageBox.Show(value.Length>0?value:"No text detected","Text Extractor");
            }
        }finally{File.Delete(tmp);}
    }
    Form recording;
    void Record(Rectangle area){
        bool gif=config.record!="MP4";
        string encoder=(Environment.GetEnvironmentVariable("PATH")??"").Split(';').Select(d=>Path.Combine(d,"ffmpeg.exe")).FirstOrDefault(p=>Path.IsPathRooted(p)&&File.Exists(p));
        if(!gif&&encoder==null)throw new Exception("MP4 requires ffmpeg.exe on PATH. Choose GIF to use the built-in recorder.");
        using(var save=new SaveFileDialog{Filter=gif?"GIF|*.gif":"MP4|*.mp4",FileName="Capture-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")}){
            if(save.ShowDialog()!=DialogResult.OK)return;
            int fps=Math.Max(1,Math.Min(20,config.frames));
            var f=Popup(26,"Recording",230,95);
            var stop=new Button{Text="■ Stop",Dock=DockStyle.Fill,BackColor=Color.DarkRed};
            stop.Click+=delegate{f.Close();};f.Controls.Add(stop);
            var screen=Screen.FromRectangle(area).WorkingArea;
            f.Location=new Point(screen.Left,area.Top-screen.Top>100?screen.Top:screen.Bottom-f.Height);
            var timer=new Timer{Interval=1000/fps};
            FileStream stream=null;Process ff=null;
            if(gif){
                stream=File.Create(save.FileName);
                try{WriteFrame(stream,area,fps);}
                catch{stream.Dispose();floating.Remove(f);f.Dispose();throw;}
            }
            else ff=Process.Start(new ProcessStartInfo(encoder,"-y -f gdigrab -framerate "+fps+" -offset_x "+area.X+" -offset_y "+area.Y+" -video_size "+area.Width+"x"+area.Height+" -i desktop -vf pad=ceil(iw/2)*2:ceil(ih/2)*2 -pix_fmt yuv420p \""+save.FileName+"\""){UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true});
            var start=DateTime.Now;
            timer.Tick+=delegate{
                try{
                    if(gif)WriteFrame(stream,area,fps);
                    else if(ff.HasExited){f.Close();MessageBox.Show("FFmpeg stopped.");return;}
                    stop.Text="■ Stop   "+(DateTime.Now-start).ToString(@"mm\:ss");
                }catch(Exception e){f.Close();Warn(e);}
            };
            f.FormClosed+=delegate{
                recording=null;timer.Dispose();
                if(stream!=null){using(stream)stream.WriteByte(59);}
                if(ff!=null)using(ff){if(!ff.HasExited){ff.StandardInput.WriteLine("q");ff.WaitForExit(5000);}}
            };
            recording=f;f.Show();timer.Start();
        }
    }
    // Keep a local palette per frame so each capture retains its own colors.
    static void WriteFrame(Stream output,Rectangle r,int fps){
        using(var frame=new Bitmap(r.Width,r.Height))
        using(var data=new MemoryStream()){
            using(var g=Graphics.FromImage(frame))g.CopyFromScreen(r.Location,Point.Empty,r.Size);
            frame.Save(data,System.Drawing.Imaging.ImageFormat.Gif);
            var bytes=data.ToArray();
            int paletteSize=3*(2<<(bytes[10]&7));
            int offset=13+paletteSize;
            while(bytes[offset]==33){
                offset+=2;
                while(bytes[offset]!=0)offset+=bytes[offset]+1;
                offset++;
            }
            if(bytes[offset]!=44)throw new InvalidDataException("Unsupported GIF frame");
            if(output.Position==0){
                output.Write(Encoding.ASCII.GetBytes("GIF89a"),0,6);
                output.Write(bytes,6,7+paletteSize);
                var loop=new byte[]{33,255,11,78,69,84,83,67,65,80,69,50,46,48,3,1,0,0,0};
                output.Write(loop,0,loop.Length);
            }
            output.Write(new byte[]{33,249,4,4,(byte)(100/fps),0,0,0},0,8);
            output.Write(bytes,offset,9);output.WriteByte((byte)(128|(bytes[10]&7)));
            output.Write(bytes,13,paletteSize);
            output.Write(bytes,offset+10,bytes.Length-offset-11);
        }
    }
}
}
