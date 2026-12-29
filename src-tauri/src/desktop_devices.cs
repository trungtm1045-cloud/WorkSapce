using System;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using Windows.Devices.Bluetooth;
using Windows.Devices.Enumeration;

partial class Desk {
    // wlanapi.h. Marshal UTF-16 arrays as NUL-terminated strings. The bytes
    // that follow the first terminator are unspecified, including for an empty SSID.
    [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
    struct AdapterRow {
        public Guid id;
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=256)]public string description;
        public uint state;
    }
    [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
    struct NetworkRow {
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=256)]public string name;
        public uint ssidLength;
        [MarshalAs(UnmanagedType.ByValArray,SizeConst=32)]public byte[] ssid;
        public uint type,count,connectable,reason,phyCount;
        [MarshalAs(UnmanagedType.ByValArray,SizeConst=8)]public uint[] phys;
        public uint more,quality,secured,auth,cipher,flags,reserved;
    }
    [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
    struct ProfileRow {
        [MarshalAs(UnmanagedType.ByValTStr,SizeConst=256)]public string name;
        public uint flags;
    }
    [DllImport("wlanapi.dll")]static extern uint WlanGetProfileList(IntPtr client,ref Guid adapter,IntPtr reserved,out IntPtr data);
    [DllImport("wlanapi.dll")]static extern uint WlanDisconnect(IntPtr client,ref Guid adapter,IntPtr reserved);
    [DllImport("wlanapi.dll")]static extern uint WlanScan(IntPtr client,ref Guid adapter,IntPtr ssid,IntPtr ie,IntPtr reserved);
    [StructLayout(LayoutKind.Sequential)]
    struct ScanNotice{public uint source,code;public Guid adapter;public uint size;public IntPtr data;}
    delegate void ScanCallback(ref ScanNotice notice,IntPtr context);
    [DllImport("wlanapi.dll")]static extern uint WlanRegisterNotification(IntPtr client,uint source,bool ignoreDuplicates,ScanCallback callback,IntPtr context,IntPtr reserved,out uint previous);
    // Use a pinned character array for temporary profiles. No immutable copy
    // of the complete XML or persisted Windows profile is required.
    [StructLayout(LayoutKind.Sequential)]
    struct TemporaryJoin{
        public uint mode;
        public IntPtr xml,ssid,bssids;
        public uint type,flags;
    }
    [DllImport("wlanapi.dll",EntryPoint="WlanConnect")]
    static extern uint ConnectOnce(IntPtr client,ref Guid adapter,ref TemporaryJoin options,IntPtr reserved);
    static IEnumerable<T> WlanRows<T>(IntPtr table) where T:struct {
        if(table==IntPtr.Zero)yield break;
        int count=Marshal.ReadInt32(table),size=Marshal.SizeOf(typeof(T));
        for(int n=0;n<count;n++)yield return (T)Marshal.PtrToStructure(IntPtr.Add(table,8+n*size),typeof(T));
    }
    static bool CheckWifiRows(){
        if(Marshal.SizeOf(typeof(AdapterRow))!=532||Marshal.SizeOf(typeof(NetworkRow))!=628||
            Marshal.SizeOf(typeof(ProfileRow))!=516||Marshal.OffsetOf(typeof(NetworkRow),"quality").ToInt32()!=604)return false;
        var raw=new byte[8+2*628];raw[0]=2;
        var bytes=System.Text.Encoding.Unicode.GetBytes("Café 5G\0junk\0lost");
        Array.Copy(bytes,0,raw,8,bytes.Length);
        raw[8+604]=88;raw[8+620]=3;
        Array.Copy(bytes,0,raw,8+628+2,bytes.Length);
        var memory=GCHandle.Alloc(raw,GCHandleType.Pinned);
        try{
            var entries=WlanRows<NetworkRow>(memory.AddrOfPinnedObject()).ToArray();
            if(entries.Length!=2||entries[0].name!="Café 5G"||entries[0].quality!=88||entries[0].flags!=3||!String.IsNullOrEmpty(entries[1].name))return false;
            var available=new KnownNetwork{profile="A",available=true,quality=65};
            var blocked=new KnownNetwork{profile="A",quality=95};
            var joined=new KnownNetwork{profile="B",connected=true,quality=25};
            var other=new KnownNetwork{profile="A",adapter=new Guid("00000000-0000-0000-0000-000000000001")};
            var ordered=KnownNetwork.Order(new[]{blocked,available,joined,other});
            var bt=new Output{container="a",active=true};
            return KnownNetwork.CheckTemporary()&&ordered.SequenceEqual(new[]{joined,available,other})&&
                Output.ForContainer(new[]{new Output{container="a"},new Output{container="b",current=true,active=true},bt},"a")==bt;
        }finally{memory.Free();}
    }
    sealed class KnownNetwork{
        public Guid adapter;
        public string profile;
        public int quality=-1;
        public bool connected,available,saved=true;
        string ssidHex;
        uint auth,cipher;
        public bool needsPassword{get;private set;}
        public bool openNetwork{get;private set;}
        public bool windowsOnly{get{return !saved&&!needsPassword&&!openNetwork;}}
        public string security{get{return auth==9?"WPA3":"WPA2";}}
        public bool Accepts(string value){return ValidPassword(value)&&(auth!=9||value.Length<64);}
        public static bool ValidPassword(string value){
            if(String.IsNullOrEmpty(value)||value.Length<8||value.Length>64)return false;
            return value.Length==64?value.All(Uri.IsHexDigit):value.All(c=>c>=' '&&c<='~');
        }
        static KnownNetwork FromScan(Guid adapter,NetworkRow row){
            if(row.quality>100)return null;
            bool known=(row.flags&2)!=0&&!String.IsNullOrEmpty(row.name);
            var item=new KnownNetwork{adapter=adapter,saved=known,profile=row.name,quality=(int)row.quality,
                connected=(row.flags&1)!=0,available=row.connectable!=0};
            if(row.ssidLength==0||row.ssidLength>32||row.ssid==null||row.ssid.Length<row.ssidLength)return known?item:null;
            int length=(int)row.ssidLength;
            item.ssidHex=BitConverter.ToString(row.ssid,0,length).Replace("-","");
            item.auth=row.auth;item.cipher=row.cipher;
            if(!known)try{
                item.profile=new System.Text.UTF8Encoding(false,true).GetString(row.ssid,0,length);
                if(String.IsNullOrWhiteSpace(item.profile)||item.profile.Any(c=>Char.IsControl(c)||
                    Char.GetUnicodeCategory(c)==System.Globalization.UnicodeCategory.Format))item.profile="0x"+item.ssidHex;
            }catch(System.Text.DecoderFallbackException){item.profile="0x"+item.ssidHex;}
            // Do not send WPA2 keys to networks with a different security type.
            item.openNetwork=row.type==1&&row.secured==0&&row.auth==1&&row.cipher==0;
            item.needsPassword=row.type==1&&row.secured!=0&&(row.auth==7||row.auth==9)&&row.cipher==4;
            return item;
        }
        char[] TemporaryXml(string password){
            if((!openNetwork&&!needsPassword)||(needsPassword?!Accepts(password):!String.IsNullOrEmpty(password)))return null;
            string prefix="<WLANProfile xmlns=\"http://www.microsoft.com/networking/WLAN/profile/v1\">"+
                "<name>WorkSpace-"+ssidHex+"</name><SSIDConfig><SSID><hex>"+ssidHex+"</hex></SSID></SSIDConfig>"+
                "<connectionType>ESS</connectionType><connectionMode>manual</connectionMode><MSM><security><authEncryption>"+
                (openNetwork?"<authentication>open</authentication><encryption>none</encryption>":"<authentication>"+(auth==9?"WPA3SAE":"WPA2PSK")+"</authentication><encryption>AES</encryption>")+
                "<useOneX>false</useOneX></authEncryption>";
            string suffix="</security></MSM></WLANProfile>";
            if(needsPassword){
                prefix+="<sharedKey><keyType>"+(password.Length==64?"networkKey":"passPhrase")+"</keyType><protected>false</protected><keyMaterial>";
                suffix="</keyMaterial></sharedKey>"+suffix;
            }
            var xml=new char[prefix.Length+suffix.Length+(needsPassword?password.Length*5:0)+1];
            prefix.CopyTo(0,xml,0,prefix.Length);
            int pos=prefix.Length;
            if(needsPassword)foreach(char c in password){
                string entity=c=='&'?"&amp;":c=='<'?"&lt;":c=='>'?"&gt;":null;
                if(entity==null)xml[pos++]=c;
                else{entity.CopyTo(0,xml,pos,entity.Length);pos+=entity.Length;}
            }
            suffix.CopyTo(0,xml,pos,suffix.Length);
            return xml;
        }
        public static KnownNetwork DemoNetwork(){
            return FromScan(Guid.Empty,new NetworkRow{ssid=new byte[]{68,101,109,111},ssidLength=4,type=1,auth=7,secured=1,cipher=4,connectable=1});
        }
        public static bool CheckTemporary(){
            var raw=System.Text.Encoding.UTF8.GetBytes("Café<>");
            var row=new NetworkRow{ssid=raw,ssidLength=(uint)raw.Length,type=1,auth=1,connectable=1};
            var plain=FromScan(Guid.Empty,row);
            row.secured=1;row.auth=7;row.cipher=4;
            var personal=FromScan(Guid.Empty,row);
            row.auth=9;
            var sae=FromScan(Guid.Empty,row);
            if(!sae.needsPassword||sae.Accepts(new string('a',64)))return false;
            row.flags=2;row.name="Saved";
            var known=FromScan(Guid.Empty,row);
            if(!known.saved||!known.needsPassword||known.profile!="Saved"||known.ssidHex!=sae.ssidHex)return false;
            row.auth=11;row.flags=0;
            var other=FromScan(Guid.Empty,row);
            if(!plain.openNetwork||!personal.needsPassword||!other.windowsOnly||personal.profile!="Café<>"||
                personal.ssidHex!="436166C3A93C3E"||Order(new[]{plain,personal,other}).Count!=3||
                personal.TemporaryXml(null)!=null||other.TemporaryXml(null)!=null)return false;
            var sample=new string('&',8);
            var xml=personal.TemporaryXml(sample);
            try{
                return xml!=null&&xml[xml.Length-1]==0&&xml.Count(c=>c=='&')==sample.Length&&
                    !ValidPassword(new string('z',64))&&ValidPassword(new string('A',64))&&!ValidPassword(new string('a',7));
            }finally{if(xml!=null)Array.Clear(xml,0,xml.Length);}
        }
        public static List<KnownNetwork> Order(IEnumerable<KnownNetwork> rows){
            // A profile may occur in multiple rows. A blocked BSS must never
            // shadow a usable one merely because it has a stronger signal.
            return rows.OrderByDescending(w=>w.connected).ThenByDescending(w=>w.available)
                .ThenByDescending(w=>w.quality).ThenBy(w=>w.profile)
                .GroupBy(w=>new{w.adapter,w.profile,w.ssidHex,w.auth,w.cipher}).Select(group=>group.First()).ToList();
        }
        public bool Apply(){return Apply(null);}
        public bool Apply(string password){
            if(smoke||(!available&&!connected)||(!needsPassword&&!String.IsNullOrEmpty(password)))return false;
            uint version;IntPtr client;
            if(WlanOpenHandle(2,IntPtr.Zero,out version,out client)!=0)return false;
            try{
                if(connected||!saved||password!=null){
                    IntPtr table;
                    if(WlanGetAvailableNetworkList(client,ref adapter,0,IntPtr.Zero,out table)!=0)return false;
                    try{
                        var fresh=WlanRows<NetworkRow>(table).Select(row=>FromScan(adapter,row));
                        if(!fresh.Any(item=>item!=null&&item.connected==connected&&item.saved==saved&&
                            item.profile==profile&&item.ssidHex==ssidHex&&item.auth==auth&&item.cipher==cipher&&
                            (connected||item.available)))return false;
                    }finally{WlanFreeMemory(table);}
                    if(connected)return WlanDisconnect(client,ref adapter,IntPtr.Zero)==0;
                    var xml=TemporaryXml(password);
                    if(xml==null)return false;
                    var handle=GCHandle.Alloc(xml,GCHandleType.Pinned);
                    try{
                        var temp=new TemporaryJoin{mode=1,xml=handle.AddrOfPinnedObject(),type=1};
                        return ConnectOnce(client,ref adapter,ref temp,IntPtr.Zero)==0;
                    }finally{Array.Clear(xml,0,xml.Length);handle.Free();}
                }
                var options=new JoinOptions{profile=profile,type=3};
                return WlanConnect(client,ref adapter,ref options,IntPtr.Zero)==0;
            }finally{WlanCloseHandle(client,IntPtr.Zero);}
        }
        // WlanGetAvailableNetworkList alone returns the driver's cached snapshot.
        // Wait on ACM scan-complete or scan-fail, once for all physical adapters.
        public bool Joined(){
            return Read().Any(item=>item.adapter==adapter&&item.connected&&item.ssidHex==ssidHex&&item.auth==auth&&item.cipher==cipher);
        }
        static bool Refresh(IntPtr client,Guid[] ids,out ScanCallback callback){
            const uint acm=8;
            var pending=new HashSet<Guid>(ids);
            int complete=0,requested=0;
            callback=delegate(ref ScanNotice note,IntPtr context){
                if(note.source!=acm||(note.code!=7&&note.code!=8))return;
                lock(pending){
                    if(pending.Remove(note.adapter)&&note.code==7)complete++;
                    System.Threading.Monitor.PulseAll(pending);
                }
            };
            uint previous;
            bool registered=WlanRegisterNotification(client,acm,false,callback,IntPtr.Zero,IntPtr.Zero,out previous)==0;
            try{
                foreach(var adapter in ids){
                    var id=adapter;
                    uint status=WlanScan(client,ref id,IntPtr.Zero,IntPtr.Zero,IntPtr.Zero);
                    if(status==5)throw new UnauthorizedAccessException();
                    if(status!=0){lock(pending)pending.Remove(id);}
                    else requested++;
                }
                var clock=System.Diagnostics.Stopwatch.StartNew();
                lock(pending){
                    while(pending.Count>0){
                        int left=4000-(int)clock.ElapsedMilliseconds;
                        if(left<=0||!System.Threading.Monitor.Wait(pending,left))break;
                    }
                    // Drivers can throttle scans or omit the completion event. Windows
                    // still exposes its latest WLAN list in both cases.
                    return requested>0&&complete>0;
                }
            }finally{
                if(registered)WlanRegisterNotification(client,0,false,null,IntPtr.Zero,IntPtr.Zero,out previous);
                GC.KeepAlive(callback);
            }
        }
        public sealed class Networks:List<KnownNetwork>{
            public bool refreshed;
        }
        public static Networks Read(bool refresh=false){
            var found=new Networks();
            ScanCallback callback=null;
            IntPtr client,adapters=IntPtr.Zero;uint version;
            if(WlanOpenHandle(2,IntPtr.Zero,out version,out client)!=0)throw new InvalidOperationException();
            try{
                if(WlanEnumInterfaces(client,IntPtr.Zero,out adapters)!=0)throw new InvalidOperationException();
                var interfaces=WlanRows<AdapterRow>(adapters).ToArray();
                if(refresh&&interfaces.Length>0)found.refreshed=Refresh(client,interfaces.Select(a=>a.id).ToArray(),out callback);
                int readable=0;
                foreach(var adapter in interfaces){
                    var id=adapter.id;
                    IntPtr networks;
                    uint status=WlanGetAvailableNetworkList(client,ref id,0,IntPtr.Zero,out networks);
                    if(status==5)throw new UnauthorizedAccessException();
                    if(status==0)try{
                        readable++;
                        foreach(var row in WlanRows<NetworkRow>(networks)){
                            var item=FromScan(id,row);
                            if(item!=null)found.Add(item);
                        }
                    }finally{WlanFreeMemory(networks);}
                    IntPtr profiles;
                    if(WlanGetProfileList(client,ref id,IntPtr.Zero,out profiles)==0)try{
                        foreach(var row in WlanRows<ProfileRow>(profiles))
                            if(!String.IsNullOrEmpty(row.name)&&!found.Any(n=>n.adapter==id&&n.saved&&n.profile==row.name))
                                found.Add(new KnownNetwork{adapter=id,profile=row.name});
                    }finally{WlanFreeMemory(profiles);}
                }
                if(interfaces.Length>0&&readable==0)throw new InvalidOperationException();
            }finally{if(adapters!=IntPtr.Zero)WlanFreeMemory(adapters);WlanCloseHandle(client,IntPtr.Zero);GC.KeepAlive(callback);}
            var ordered=Order(found);
            found.Clear();found.AddRange(ordered);return found;
        }
    }

    [ComImport,Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface AudioCollection{void Count(out uint total);void Item(uint i,out AudioDevice device);}
    // IPolicyConfig on desktop Windows. Leave communications routing alone.
    [ComImport,Guid("F8679F50-850A-41CF-9C72-430F290290C8"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface AudioPolicy{
        void GetMixFormat();void GetDeviceFormat();void ResetDeviceFormat();void SetDeviceFormat();
        void GetProcessingPeriod();void SetProcessingPeriod();void GetShareMode();void SetShareMode();
        void GetPropertyValue();void SetPropertyValue();
        void SetDefaultEndpoint([MarshalAs(UnmanagedType.LPWStr)]string device,int role);
    }
    [ComImport,Guid("2A07407E-6497-4A18-9787-32F79BD0D98F"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface AudioTopology{void Count(out uint total);void Connector(uint n,out AudioConnector port);}
    [ComImport,Guid("9C2C4058-23F5-41DE-877A-DF3AF236A09E"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface AudioConnector{
        void Kind();void Direction();void Connect();void Disconnect();void IsConnected();void Other();void ConnectorId();
        void AdapterId([MarshalAs(UnmanagedType.LPWStr)]out string id);
    }
    [StructLayout(LayoutKind.Sequential)]
    struct AudioProperty{public Guid set;public uint id,flags;}
    [ComImport,Guid("28F54685-06FD-11D2-B27A-00A0C9223196"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface AudioFilter{
        [PreserveSig]int KsProperty(ref AudioProperty prop,uint size,IntPtr data,uint length,out uint written);
    }
    static void ReleaseAudio(params object[] objects){
        foreach(var instance in objects)if(instance!=null&&Marshal.IsComObject(instance))Marshal.ReleaseComObject(instance);
    }
    static AudioDevices AudioEnumerator(){
        return (AudioDevices)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")));
    }
    static string DefaultId(AudioDevices devices,int role){
        AudioDevice device=null;
        try{devices.GetDefaultAudioEndpoint(0,role,out device);string id;device.GetId(out id);return id;}
        catch(COMException){return "";}
        finally{ReleaseAudio(device);}
    }
    static string AudioValue(WindowProperties properties,string fmt,uint index){
        var key=new PropertyKey{fmt=new Guid(fmt),index=index};
        AppValue v=new AppValue();
        try{
            properties.GetValue(ref key,out v);
            if(v.ptr!=IntPtr.Zero){
                if(v.kind==31)return Marshal.PtrToStringUni(v.ptr);
                if(v.kind==72)return ((Guid)Marshal.PtrToStructure(v.ptr,typeof(Guid))).ToString();
            }
            return "";
        }finally{PropVariantClear(ref v);}
    }
    sealed class Output{
        public string id,name,container;
        public bool active,current;
        public static Output ForContainer(IEnumerable<Output> endpoints,string container){
            // A headset can expose both hands-free and stereo endpoints.
            if(String.IsNullOrEmpty(container))return null;
            return endpoints.Where(a=>a.container==container)
                .OrderByDescending(a=>a.active).ThenByDescending(a=>a.current).FirstOrDefault();
        }
        public static List<Output> Read(bool includeUnplugged){
            AudioDevices devices=null;AudioCollection endpoints=null;
            var list=new List<Output>();
            try{
                devices=AudioEnumerator();
                var current=DefaultId(devices,1);
                devices.EnumAudioEndpoints(0,includeUnplugged?9:1,out endpoints);
                uint count;endpoints.Count(out count);
                for(uint i=0;i<count;i++){
                    AudioDevice device=null;WindowProperties props=null;
                    try{
                        endpoints.Item(i,out device);
                        string id;device.GetId(out id);uint state;device.GetState(out state);
                        device.OpenPropertyStore(0,out props);
                        var name=AudioValue(props,"a45c254e-df1c-4efd-8020-67d146a850e0",14);
                        var container=AudioValue(props,"8c7ed206-3f8a-4827-b3ab-ae9e1faefc6c",2);
                        if(!String.IsNullOrWhiteSpace(name))list.Add(new Output{id=id,name=name,container=container,current=id==current,active=state==1});
                    }catch(COMException){}finally{ReleaseAudio(props,device);}
                }
                return list.OrderByDescending(item=>item.current).ThenBy(item=>item.name).ToList();
            }finally{ReleaseAudio(endpoints,devices);}
        }
        public bool Use(){
            if(smoke||!active)return false;
            AudioDevices devices=null;AudioDevice device=null;AudioPolicy policy=null;
            try{
                devices=AudioEnumerator();devices.GetDevice(id,out device);
                uint state;device.GetState(out state);if(state!=1)return false;
                string before=DefaultId(devices,0);
                policy=(AudioPolicy)Activator.CreateInstance(Type.GetTypeFromCLSID(new Guid("870AF99C-171D-4F9E-AF0D-E63DF40C2BC9")));
                policy.SetDefaultEndpoint(id,0);
                bool applied=false;
                try{
                    policy.SetDefaultEndpoint(id,1);
                    applied=DefaultId(devices,1)==id;
                    return applied;
                }finally{
                    if(!applied&&before!=""&&before!=id&&DefaultId(devices,0)==id)
                        policy.SetDefaultEndpoint(before,0);
                }
            }finally{ReleaseAudio(policy,device,devices);}
        }
        // Only an explicit action on a matching paired audio endpoint reaches this call.
        public bool Bluetooth(bool connect){
            if(smoke||String.IsNullOrEmpty(container))return false;
            AudioDevices devices=null;AudioDevice device=null,adapter=null;AudioConnector port=null;
            WindowProperties props=null;
            object topology=null,filter=null;
            try{
                devices=AudioEnumerator();devices.GetDevice(id,out device);
                device.OpenPropertyStore(0,out props);
                if(AudioValue(props,"8c7ed206-3f8a-4827-b3ab-ae9e1faefc6c",2)!=container)return false;
                uint state;device.GetState(out state);
                if(state==(connect?1u:8u))return true;
                if(state!=(connect?8u:1u))return false;
                var iid=typeof(AudioTopology).GUID;device.Activate(ref iid,23,IntPtr.Zero,out topology);
                ((AudioTopology)topology).Connector(0,out port);string adapterId;port.AdapterId(out adapterId);
                devices.GetDevice(adapterId,out adapter);iid=typeof(AudioFilter).GUID;
                adapter.Activate(ref iid,23,IntPtr.Zero,out filter);
                var prop=new AudioProperty{set=new Guid("7FA06C40-B8F6-4C7E-8556-E8C33A12E54D"),id=connect?0u:1u,flags=1};
                uint written;
                return ((AudioFilter)filter).KsProperty(ref prop,(uint)Marshal.SizeOf(prop),IntPtr.Zero,0,out written)>=0;
            }finally{ReleaseAudio(filter,adapter,port,topology,props,device,devices);}
        }
    }

    sealed class Accessory{
        public string name,container;
        public bool paired,connected;
        public Output speaker;
        public DeviceInformation device;
        static async Task<DeviceInformationCollection> Query(string selector,string[] properties,int timeout){
            try{
                var query=DeviceInformation.FindAllAsync(selector,properties,DeviceInformationKind.AssociationEndpoint);
                var pending=query.AsTask();
                if(await Task.WhenAny(pending,Task.Delay(timeout))!=pending){query.Cancel();return null;}
                return await pending;
            }catch(Exception){return null;}
        }
        public static async Task<List<Accessory>> Read(bool paired){
            var list=new List<Accessory>();
            var properties=new[]{"System.Devices.Aep.IsConnected","System.Devices.Aep.ContainerId"};
            var selectors=new[]{BluetoothDevice.GetDeviceSelectorFromPairingState(paired),BluetoothLEDevice.GetDeviceSelectorFromPairingState(paired)};
            var results=await Task.WhenAll(selectors.Select(s=>Query(s,properties,paired?4500:9000)));
            if(results.All(items=>items==null))throw new InvalidOperationException();
            foreach(var items in results){
                if(items==null)continue;
                foreach(var dev in items){
                    try{
                        if(String.IsNullOrWhiteSpace(dev.Name)||dev.Pairing.IsPaired!=paired||(!paired&&!dev.Pairing.CanPair))continue;
                        object id,connected;
                        dev.Properties.TryGetValue(properties[1],out id);
                        dev.Properties.TryGetValue(properties[0],out connected);
                        Guid key;
                        string container=Guid.TryParse(Convert.ToString(id),out key)&&key!=Guid.Empty?key.ToString():"";
                        var previous=list.FirstOrDefault(a=>a.device.Id==dev.Id||(container!=""&&a.container==container));
                        bool live=connected is bool&&(bool)connected;
                        if(previous!=null){previous.connected|=live;continue;}
                        list.Add(new Accessory{device=dev,name=dev.Name,paired=paired,container=container,connected=live});
                    }catch(COMException){/* A device disappeared during enumeration. */}
                }
            }
            if(paired){
                try{
                    var outputs=await Task.Run(()=>Output.Read(true));
                    foreach(var item in list.Where(i=>i.container!="")){
                        item.speaker=Output.ForContainer(outputs,item.container);
                        if(item.speaker!=null)item.connected=item.speaker.active;
                    }
                }catch(Exception){}
            }
            return list.OrderByDescending(a=>a.connected).ThenBy(a=>a.name).ToList();
        }
        public async Task<bool> Pair(){
            if(smoke||paired||device==null||!device.Pairing.CanPair)return false;
            var result=await device.Pairing.PairAsync();
            return result.Status==DevicePairingResultStatus.Paired||result.Status==DevicePairingResultStatus.AlreadyPaired;
        }
    }
}
