package com.modozu.phonelink;

import android.app.*;
import android.os.*;
import android.view.*;
import android.widget.*;
import android.content.*;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.hardware.Camera;
import android.net.Uri;

import android.database.Cursor;
import android.provider.OpenableColumns;
import java.io.*;
import java.util.concurrent.*;
import org.json.JSONObject;
import com.google.zxing.*;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.qrcode.QRCodeReader;

public class Main extends Activity {
    final Handler handler=new Handler(Looper.getMainLooper());
    final ExecutorService io=Executors.newSingleThreadExecutor();
    final ExecutorService mediaFiles=Executors.newSingleThreadExecutor();
    final ExecutorService controls=Executors.newSingleThreadExecutor();
    final ExecutorService frames=Executors.newSingleThreadExecutor();
    final int mint=0xff79e5c4, muted=0xffacbfd6, panel=0xff1b293f;
    final Runnable tick=this::poll;
    LivePanel live;
    PhoneUpdate updater;
    Standby standby;
    Library library;
    Studio studio;
    PhonePad pad;
    ProjectPanel projectPanel;
    DesktopViewer desktop;
    static void installNetworkCheck(Context context){
        android.net.ConnectivityManager cm=context.getApplicationContext().getSystemService(android.net.ConnectivityManager.class);
        Peer.vpn=()->{
            try{
                android.net.NetworkCapabilities caps=cm.getNetworkCapabilities(cm.getActiveNetwork());
                return caps!=null&&caps.hasTransport(android.net.NetworkCapabilities.TRANSPORT_VPN);
            }catch(RuntimeException ignored){return false;}
        };
    }
    Backup backup;
    CheckBox music;
    String mediaScope="";
    void media(JSONObject cmd){
        if(!running||mediaScope.isEmpty()||cmd==null||!mediaScope.equals(cmd.optString("scope")))return;
        try{
            android.media.AudioManager mgr=getSystemService(android.media.AudioManager.class);
            String op=cmd.optString("op");
            if(op.equals("quieter")||op.equals("louder")){
                mgr.adjustStreamVolume(android.media.AudioManager.STREAM_MUSIC,op.equals("louder")?1:-1,android.media.AudioManager.FLAG_SHOW_UI);
                return;
            }
            int key;
            switch(op){
                case "previous":key=KeyEvent.KEYCODE_MEDIA_PREVIOUS;break;
                case "next":key=KeyEvent.KEYCODE_MEDIA_NEXT;break;
                case "playPause":key=KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE;break;
                default:return;
            }
            mgr.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN,key));
            mgr.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_UP,key));
        }catch(RuntimeException e){feedback.setText("Ứng dụng nhạc không nhận lệnh.");}
    }
    boolean refreshPending;
    void refreshFromPC(){if(busy)refreshPending=true;else schedule(100);}
    @Override public void onUserInteraction(){super.onUserInteraction();if(standby!=null)standby.arm();}
    Vault vault;
    volatile Peer peer;
    LinearLayout page,tools,textBox,fileBox;
    TextView status,detail,code,received,feedback;
    Button scan,forget,download,openWeb,routeButton;
    TextView fromPC,buildStatus;
    String webTarget="";
    void showWeb(){
        String url=webTarget;
        if(!online||!allowText||!Developer.browserUrl(url))return;
        String warning=url.startsWith("https:")?"Chỉ tiếp tục khi trình duyệt xác nhận chứng chỉ hợp lệ.":"HTTP không mã hóa. Chỉ mở trên mạng tin cậy.";
        new AlertDialog.Builder(this).setTitle("Mở URL đã nhận?")
            .setMessage(url+"\n\n"+warning)
            .setPositiveButton("Mở",(d,i)->{
                try{startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE));}
                catch(RuntimeException e){feedback.setText("Không tìm thấy ứng dụng mở URL.");}
            }).setNegativeButton("Hủy",null).show();
    }
    final java.util.ArrayList<String> clips=new java.util.ArrayList<>();
    void remember(String value){
        if(value.isEmpty()||!allowText)return;
        clips.remove(value);clips.add(0,value);
        if(clips.size()>12)clips.remove(12);
    }
    void showHistory(){
        if(clips.isEmpty()){feedback.setText("Chưa có văn bản trong phiên.");return;}
        String[] items=clips.toArray(new String[0]);
        String[] titles=new String[items.length];
        for(int i=0;i<items.length;i++)titles[i]=items[i].substring(0,Math.min(90,items[i].length())).replace('\n',' ');
        new AlertDialog.Builder(this).setTitle("Sao chép văn bản đã chia sẻ")
            .setItems(titles,(d,i)->{
                if(allowText&&online)getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("PhoneLink",items[i]));
            }).setNegativeButton("Đóng",null).setNeutralButton("Xóa lịch sử trên máy này",(d,i)->clips.clear()).show();
    }
    EditText message;
    Camera camera;Dialog scanner;
    volatile boolean running,online;
    boolean busy,saved;
    Transfers transfers;
    LinearLayout shared;
    TextView sharedInfo;
    java.util.ArrayList<Uri> pending=new java.util.ArrayList<>();
    String pendingText="";
    boolean allowText;
    int reconnectAttempts;
    String filename="",candidate="";
    PeerDiscovery discovery;
    int dp(int x){return Math.round(x*getResources().getDisplayMetrics().density);}
    GradientDrawable bg(int color){GradientDrawable g=new GradientDrawable();g.setCornerRadius(dp(15));g.setColor(color);return g;}
    void add(LinearLayout parent,View v){LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(-1,-2);lp.topMargin=dp(10);parent.addView(v,lp);}
    LinearLayout box(LinearLayout parent){
        LinearLayout b=new LinearLayout(this);b.setOrientation(1);add(parent,b);
        if(parent!=page)return b;
        b.setBackground(bg(panel));b.setPadding(dp(16),dp(8),dp(16),dp(18));return b;
    }
    TextView label(LinearLayout parent,String title,int size,int color){
        TextView t=new TextView(this);t.setText(title);t.setTextColor(color);t.setTextSize(size);
        if(size>=18)t.setTypeface(Typeface.DEFAULT_BOLD);add(parent,t);return t;
    }
    Button button(LinearLayout parent,String title,boolean primary,Runnable action){
        Button b=new Button(this);b.setText(title);b.setAllCaps(false);b.setTextColor(primary?0xff112334:0xffdaeaff);
        b.setBackground(bg(primary?mint:0xff2b415e));b.setOnClickListener(v->action.run());add(parent,b);return b;
    }
    static final class Draft {
        final String owner,text;
        final java.util.ArrayList<String> history;
        Draft(Main app){
            owner=app.peer.pin;
            text=app.message.getText().toString();
            history=new java.util.ArrayList<>(app.clips);
        }
    }
    private Draft pendingDraft;
    @Override public Object onRetainNonConfigurationInstance(){
        if(saved&&peer!=null&&allowText&&online)return new Draft(this);
        return pendingDraft;
    }
    @Override public void onCreate(Bundle state){
        super.onCreate(state);installNetworkCheck(this);vault=new Vault(this);discovery=new PeerDiscovery(this);
        ScrollView root=new ScrollView(this);root.setBackgroundColor(0xff10192a);
        root.setOnApplyWindowInsetsListener((v,i)->{v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());return i;});
        page=new LinearLayout(this);page.setOrientation(1);page.setPadding(dp(20),dp(16),dp(20),dp(30));root.addView(page);setContentView(root);
        label(page,"WORKSPACE    /    "+PhoneUpdate.version(this),12,mint);label(page,"PhoneLink",32,Color.WHITE);
        LinearLayout card=box(page);status=label(card,"Kết nối máy tính",21,mint);
        detail=label(card,"Mở WorkSpace → PhoneLink → Ghép Android trên PC. Dùng chung mạng Wi-Fi riêng và quét QR trong ứng dụng này.",15,muted);
        code=label(card,"",30,Color.WHITE);code.setGravity(Gravity.CENTER);code.setVisibility(View.GONE);
        scan=button(card,"Quét mã QR",true,this::scan);
        routeButton=button(card,"Kết nối PC · LAN / Tailscale",false,this::switchAddress);
        routeButton.setVisibility(View.GONE);
        shared=box(page);shared.setVisibility(View.GONE);
        sharedInfo=label(shared,"",15,Color.WHITE);
        button(shared,"Đưa vào hàng đợi / bản nháp",true,this::confirmShare);
        button(shared,"Bỏ qua",false,this::clearShare);
        standby=new Standby(this);
        live=new LivePanel(this);
        tools=box(page);tools.setVisibility(View.GONE);
        updater=new PhoneUpdate(this);
        desktop=new DesktopViewer(this,tools);
        projectPanel=new ProjectPanel(this,tools);
        LinearLayout screen=box(tools);
        label(screen,"Màn hình Android",18,Color.WHITE);
        button(screen,"Chia sẻ màn hình",true,()->screenOptions(null));
        button(screen,"Chia sẻ và điều khiển…",false,this::selectControl);
        button(screen,"Dừng chia sẻ",false,()->stopService(new Intent(this,ScreenService.class)));
        studio=new Studio(this,screen);
        pad=new PhonePad(this,screen);
        music=new CheckBox(this);
        music.setText("Điều khiển nhạc và âm lượng từ PC khi mở PhoneLink");
        music.setSaveEnabled(false);add(tools,music);
        music.setOnCheckedChangeListener((b,on)->{mediaScope=on?Library.token():"";if(running&&online)refreshFromPC();});
        textBox=box(tools);
        buildStatus=label(textBox,"",15,mint);
        buildStatus.setVisibility(View.GONE);
        fromPC=label(textBox,"Văn bản từ máy tính",18,Color.WHITE);
        received=label(textBox,"",16,muted);received.setTextIsSelectable(true);
        openWeb=button(textBox,"Mở liên kết",true,this::showWeb);
        openWeb.setVisibility(View.GONE);
        button(textBox,"Sao chép",false,()->{getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("PhoneLink",received.getText()));});
        message=new EditText(this);message.setHint("Gửi văn bản đến PC");message.setTextSize(16);message.setMinLines(2);message.setMaxLines(6);add(textBox,message);
        button(textBox,"Dán từ clipboard",false,()->{
            ClipData clip=getSystemService(ClipboardManager.class).getPrimaryClip();
            if(clip!=null&&clip.getItemCount()>0)message.setText(clip.getItemAt(0).getText());
        });
        button(textBox,"Gửi văn bản",true,()->{String t=message.getText().toString();runTransfer(p->{p.text(t);handler.post(()->{if(peer==p)remember(t);});});});
        button(textBox,"Lịch sử clipboard · 12 mục",false,this::showHistory);
        fileBox=box(tools);label(fileBox,"Chia sẻ file",18,Color.WHITE);
        button(fileBox,"Chọn nhiều file gửi đến PC",true,()->startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true).setType("*/*"),2));
        button(fileBox,"Gửi thư mục dưới dạng ZIP",false,()->new AlertDialog.Builder(this).setTitle("Kiểm tra thư mục trước khi gửi").setMessage("Các file và thư mục con sẽ được đóng gói ZIP. Chỉ chọn nội dung muốn chia sẻ.").setPositiveButton("Chọn thư mục",(d,i)->startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE),4)).setNegativeButton("Hủy",null).show());
        library=new Library(this);
        button(fileBox,"Gửi ảnh clipboard",false,()->ClipImage.send(this));
        transfers=new Transfers(this);
        backup=new Backup(this);
        download=button(fileBox,"Lưu file",false,()->startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE,filename),3));
        feedback=label(page,"",14,mint);

        forget=button(page,"Quên máy tính",false,()->new AlertDialog.Builder(this).setTitle("Xóa ghép nối trên điện thoại?").setMessage("Trên PC hãy chọn Thu hồi để vô hiệu hóa khóa và ghép lại.").setPositiveButton("Quên",(d,i)->reset()).setNegativeButton("Hủy",null).show());
        forget.setVisibility(View.GONE);
        label(page,"LAN  •  USB  •  Tailscale / VPN riêng",13,muted);
        try{peer=vault.load();saved=peer!=null;}catch(Exception e){feedback.setText("Không đọc được khóa đã lưu. Mở khóa điện thoại và thử lại.");}
        Object previous=getLastNonConfigurationInstance();
        if(previous instanceof Draft)pendingDraft=(Draft)previous;
        if(state==null||state.getBoolean("pendingShare"))readShare(getIntent());
        if(peer!=null){routeButton.setVisibility(View.VISIBLE);scan.setVisibility(View.GONE);forget.setVisibility(View.VISIBLE);status.setText("Đang kết nối lại…");detail.setText(peer.address);}
    }
    @Override protected void onSaveInstanceState(Bundle state){
        super.onSaveInstanceState(state);
        state.putBoolean("pendingShare",!pending.isEmpty()||!pendingText.isEmpty());
    }
    @Override protected void onResume(){
        super.onResume();running=true;reconnectAttempts=0;Live.activity=this;Live.foreground(true);standby.resume();
        Peer synced=Live.pc;
        if(!busy&&saved&&peer!=null&&synced!=null&&peer.secret.equals(synced.secret)&&!peer.address.equals(synced.address)){
            candidate=synced.address;online=false;
        }
        transfers.foreground();live.resumed();schedule(0);
    }
    @Override protected void onPause(){running=false;projectPanel.draw(null);desktop.stop();studio.stop();pad.stop();music.setChecked(false);transfers.minimized();library.stop();standby.pause();Live.foreground(false);handler.removeCallbacks(tick);stopSearch();if(scanner!=null)scanner.dismiss();super.onPause();}
    @Override protected void onDestroy(){desktop.dispose();backup.dispose();standby.dispose();transfers.dispose();io.shutdownNow();frames.shutdownNow();controls.shutdownNow();mediaFiles.shutdownNow();super.onDestroy();}
    @Override public void onBackPressed(){if(!standby.exit())super.onBackPressed();}
    void switchAddress(){
        if(!saved||peer==null||ScreenService.active){
            feedback.setText("Ghép đôi trước và dừng chia sẻ màn hình trước khi đổi mạng.");return;
        }
        EditText address=new EditText(this);address.setText(peer.address);address.setSingleLine();
        Peer selected=peer;
        LinearLayout routes=new LinearLayout(this);routes.setOrientation(LinearLayout.VERTICAL);
        routes.setPadding(dp(20),dp(6),dp(20),dp(4));
        if(!selected.lanAddress.isEmpty())button(routes,"LAN  ·  "+selected.lanAddress,false,()->address.setText(selected.lanAddress));
        if(!selected.vpnAddress.isEmpty())button(routes,"VPN  ·  "+selected.vpnAddress,false,()->address.setText(selected.vpnAddress));
        address.setHint("IPv4:port");routes.addView(address);
        new AlertDialog.Builder(this).setTitle("Kết nối PC đã ghép")
            .setMessage("Chọn địa chỉ đã lưu hoặc nhập IP:cổng từ PhoneLink trên PC. Để dùng Tailscale, bật cùng mạng riêng trên hai máy. Chỉ lưu địa chỉ sau khi xác minh PC.")
            .setView(routes).setNegativeButton("Hủy",null)
            .setPositiveButton("Kết nối",(d,i)->{
                String next=address.getText().toString().trim();
                if(!Peer.endpoint(next)){feedback.setText("Kiểm tra địa chỉ IPv4, cổng và trạng thái VPN riêng.");return;}
                if(busy||peer!=selected||!saved||ScreenService.active){feedback.setText("Đang truyền dữ liệu. Thử lại sau.");return;}
                projectPanel.draw(null);desktop.stop();studio.stop();pad.stop();stopSearch();reconnectAttempts=0;candidate=next;schedule(0);
            }).show();
    }
    void selectControl(){
        if(!online||peer==null||ScreenService.active)return;
        if(TouchService.instance==null){
            new AlertDialog.Builder(this).setTitle("Quyền chạm và vuốt")
                .setMessage("Quyền tùy chọn cho phép PC đã ghép chạm và vuốt trong ứng dụng bạn chọn. PhoneLink kiểm tra tên gói khi đổi cửa sổ, không đọc cây nội dung. Chạy nền không cần quyền này. Nếu Android chặn, bạn vẫn có thể chỉ xem. Không cấp quyền nếu có cảnh báo ứng dụng nguy hiểm.")
                .setNegativeButton("Hủy",null).setNeutralButton("Chỉ xem",(d,i)->screenOptions(null))
                .setPositiveButton("Mở trợ năng",(d,i)->{
                    try{startActivity(new Intent(android.provider.Settings.ACTION_ACCESSIBILITY_SETTINGS));}
                    catch(RuntimeException blocked){feedback.setText("Android không cho mở Trợ năng. Vẫn có thể dùng chế độ chỉ xem.");}
                }).show();
            return;
        }
        android.content.pm.PackageManager pm=getPackageManager();
        java.util.TreeMap<String,String> choices=new java.util.TreeMap<>(String.CASE_INSENSITIVE_ORDER);
        for(android.content.pm.ResolveInfo r:pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER),0)){
            String pkg=r.activityInfo.packageName;
            if(pkg.equals(getPackageName())||(r.activityInfo.applicationInfo.flags&android.content.pm.ApplicationInfo.FLAG_SYSTEM)!=0)continue;
            choices.put(r.loadLabel(pm)+"\n"+pkg,pkg);
        }
        String[] names=choices.keySet().toArray(new String[0]);
        if(names.length==0){feedback.setText("Chưa tìm thấy ứng dụng người dùng phù hợp.");return;}
        new AlertDialog.Builder(this).setTitle("Chọn ứng dụng cho phiên này")
            .setItems(names,(d,i)->screenOptions(choices.get(names[i]))).setNegativeButton("Hủy",null).show();
    }
    private String screenTarget;
    private Peer screenPeer;
    private boolean screenAudio;
    void chooseScreen(boolean audio){
        if(!online||peer==null||screenPeer!=peer)return;
        screenAudio=audio;
        if(audio&&checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)!=0){
            requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO},62);
            return;
        }
        android.media.projection.MediaProjectionManager manager=getSystemService(android.media.projection.MediaProjectionManager.class);
        Intent capture=screenTarget!=null&&Build.VERSION.SDK_INT>=34
            ?manager.createScreenCaptureIntent(android.media.projection.MediaProjectionConfig.createConfigForDefaultDisplay())
            :manager.createScreenCaptureIntent();
        startActivityForResult(capture,61);
    }
    int screenQuality;
    void screenOptions(String target){
        if(ScreenService.active){feedback.setText("Dừng chia sẻ hiện tại trước khi tạo phiên mới.");return;}
        if(!online||peer==null)return;
        screenPeer=peer;screenTarget=target;
        String warning=target==null?"Chỉ xem. ":"Cho phép PC chạm và vuốt trong "+target+" cho phiên này. Toàn màn hình sẽ được chia sẻ. Mở ứng dụng đó ở chế độ toàn màn hình, không dùng chia đôi hoặc cửa sổ nổi. Rời ứng dụng sẽ ngắt quyền chuột. ";
        AlertDialog.Builder dialog=new AlertDialog.Builder(this).setTitle("Chia sẻ với "+peer.address+"?")
            .setMessage(warning+"Mở cửa sổ ghim PhoneLink trên PC trước. Chỉ chia sẻ nội dung an toàn. Âm thanh chỉ lấy từ ứng dụng cho phép, không dùng micro.")
            .setPositiveButton(target==null?"Chỉ hình ảnh":"Đồng ý điều khiển",(d,i)->chooseScreen(false)).setNegativeButton("Hủy",null);
        screenQuality=2;
        {
            android.widget.Spinner quality=new android.widget.Spinner(dialog.getContext());
            quality.setAdapter(new android.widget.ArrayAdapter<String>(dialog.getContext(),android.R.layout.simple_spinner_dropdown_item,
                new String[]{"HD · H.264 · tối đa 720p","Full HD · H.264 · tối đa 1080p","JPEG · tương thích"}));
            dialog.setView(quality);
            dialog.setPositiveButton(target==null?"Chỉ hình ảnh":"Đồng ý điều khiển",(d,i)->{screenQuality=quality.getSelectedItemPosition();chooseScreen(false);});
            if(Build.VERSION.SDK_INT>=29)dialog.setNeutralButton(target==null?"Kèm âm thanh":"Đồng ý kèm tiếng",(d,i)->{screenQuality=quality.getSelectedItemPosition();chooseScreen(true);});
        }
        dialog.show();
    }
    void reset(){
        pendingDraft=null;
        projectPanel.draw(null);desktop.stop();studio.stop();pad.stop();music.setChecked(false);backup.stop();
        screenPeer=null;
        stopService(new Intent(this,ScreenService.class));
        clips.clear();library.stop();ClipImage.clear(this);standby.reset();Live.forget(this);live.panel.setVisibility(View.GONE);transfers.clear();clearShare();stopSearch();handler.removeCallbacks(tick);peer=null;candidate="";saved=online=false;vault.forget();
        received.setText("");message.setText("");code.setText("");feedback.setText("");
        routeButton.setVisibility(View.GONE);tools.setVisibility(View.GONE);forget.setVisibility(View.GONE);code.setVisibility(View.GONE);
        scan.setVisibility(View.VISIBLE);scan.setEnabled(true);status.setText("Chưa ghép nối");detail.setText("Tạo QR ghép Android trên máy tính.");
    }
    void schedule(long delay){handler.removeCallbacks(tick);if(running&&peer!=null)handler.postDelayed(tick,delay);}
    void join(String qr){
        if(busy||peer!=null)return;
        Peer p;
        try{p=Peer.parse(qr);}catch(IOException e){feedback.setText("Hãy quét QR Ghép Android, không dùng QR trình duyệt.");return;}
        scan.setEnabled(false);busy=true;status.setText("Đang xác minh PC…");feedback.setText("");
        io.execute(()->{
            try{
                JSONObject o=p.call("join",qr.substring(qr.lastIndexOf('|')+1),Build.MODEL);
                p.key=o.getString("key");p.code=o.getString("code");
                handler.post(()->{
                    if(isDestroyed())return;busy=false;peer=p;scan.setVisibility(View.GONE);forget.setVisibility(View.VISIBLE);
                    status.setText("Chờ xác nhận");detail.setText("So sánh mã này và chọn quyền trên PC.");
                    code.setVisibility(View.VISIBLE);code.setText(p.code);schedule(500);
                });
            }catch(Exception e){handler.post(()->{busy=false;scan.setEnabled(true);status.setText("Không ghép được");detail.setText("Kiểm tra Wi-Fi, địa chỉ LAN hoặc tạo QR mới.");});}
        });
    }
    void poll(){
        if(peer==null||busy||!running)return;
        busy=true;refreshPending=false;Peer p=peer;
        String next=candidate,mediaToken=mediaScope;candidate="";
        io.execute(()->{
            try{
                Peer link=p;
                if(!next.isEmpty()){
                    link=new Peer();link.address=next;link.pin=p.pin;link.secret=p.secret;
                }
                if(link.key.isEmpty())link.key=link.call("resume",link.secret,"").getString("key");
                JSONObject o=link.call("state",link.key,mediaToken);
                final String verifiedKey=link.key;
                handler.post(()->{
                    busy=false;if(peer!=p||isDestroyed())return;
                    reconnectAttempts=0;
                    if(o.optBoolean("approved")){
                        if(!next.isEmpty()){p.remember(p.address);p.address=next;p.key=verifiedKey;p.remember(next);}
                        try{if(!saved||!next.isEmpty()){vault.save(p);saved=true;}}catch(Exception e){feedback.setText("Không lưu được khóa trên điện thoại.");}
                        routeButton.setVisibility(saved?View.VISIBLE:View.GONE);stopSearch();online=true;standby.connected();
                        Live.attach(this,p,o.optBoolean("notifications"));code.setVisibility(View.GONE);
                        status.setText("●  Đã kết nối");detail.setText((Peer.overlay(p.address)?"VPN riêng  ·  ":"LAN  ·  ")+p.address+(Live.streaming()?"  ·  WebSocket TLS":"  ·  HTTPS"));
                        tools.setVisibility(View.VISIBLE);
                        textBox.setVisibility(o.optBoolean("allowText")?View.VISIBLE:View.GONE);
                        allowText=o.optBoolean("allowText");
                        if(pendingDraft!=null){
                            if(allowText&&peer.pin.equals(pendingDraft.owner)){
                                clips.addAll(pendingDraft.history);
                                if(message.length()==0)message.setText(pendingDraft.text);
                            }
                            pendingDraft=null;
                        }
                        live.restoreBackground();
                        live.refresh();updater.state(o.optString("apkVersion",""));
                        projectPanel.draw(o.optJSONObject("projects"));
                        desktop.state(o.optBoolean("desktopView"),o.optBoolean("desktopV2"),o.optJSONObject("away"));transfers.state(o);library.state(o);pad.state(o.optJSONObject("pad"));media(o.optJSONObject("media"));backup.connected();
                        fileBox.setVisibility(transfers.ready()?View.VISIBLE:View.GONE);
                        String text=o.optString("text","");if(!allowText)clips.clear();
                        if(!text.contentEquals(received.getText())){received.setText(text);remember(text);}
                        String source=o.optString("source","");
                        fromPC.setText(source.isEmpty()?"Văn bản từ máy tính":source);
                        webTarget=o.optBoolean("web")&&Developer.browserUrl(text)?text:"";
                        openWeb.setVisibility(webTarget.isEmpty()?View.GONE:View.VISIBLE);
                        JSONObject event=o.optJSONObject("event");
                        buildStatus.setVisibility(event==null?View.GONE:View.VISIBLE);
                        if(event!=null){
                            buildStatus.setText("Trạng thái gần nhất · "+event.optString("text",""));
                            Live.showEvent(this,event);
                        }
                        filename=o.isNull("file")?"":o.optString("file","");
                        download.setVisibility(filename.isEmpty()?View.GONE:View.VISIBLE);download.setText("Lưu "+filename);
                    }else{
                        if(online)disconnectTools(true);
                        status.setText("Chờ xác nhận trên PC");
                        code.setVisibility(View.VISIBLE);
                    }
                    schedule(refreshPending?100:online?LinkPolicy.pollMs(Live.streaming(),!mediaScope.isEmpty(),library.share!=null,getSystemService(PowerManager.class).isPowerSaveMode()):1100);
                });
            }catch(Exception e){
                boolean denied="HTTP 403".equals(e.getMessage());
                if(denied&&next.isEmpty())p.key="";
                boolean cert=Peer.certificateError(e);
                handler.post(()->{
                busy=false;if(peer!=p||isDestroyed())return;
                if(!next.isEmpty()){
                    android.widget.Toast.makeText(this,cert?"Chứng chỉ không khớp hoặc hết hạn. Giữ nguyên địa chỉ cũ.":"Chưa xác minh được địa chỉ mới. Kiểm tra VPN và phiên trên PC. Giữ địa chỉ cũ.",android.widget.Toast.LENGTH_LONG).show();
                    schedule(1500);return;
                }
                disconnectTools(denied||cert);
                if(cert){
                    status.setText("Đã dừng kết nối");detail.setText("Chứng chỉ PC không khớp hoặc đã hết hạn. Kiểm tra lại thiết bị.");return;
                }
                status.setText("Mất kết nối");detail.setText("Đang tìm lại máy tính. Kiểm tra mạng và phiên Android trên PC. Nếu đã thu hồi, hãy quên và ghép mới.");
                int delay=saved?Math.min(30,LinkPolicy.retry(++reconnectAttempts)):5;
                if(Peer.overlay(p.address)){
                    if(LinkPolicy.vpnPaused(reconnectAttempts)){
                        status.setText("VPN · Tạm dừng thử lại");detail.setText("Mở lại Kết nối PC để thử lại địa chỉ đã lưu.");return;
                    }
                    detail.setText(!Peer.vpn.getAsBoolean()?"Bật Tailscale trên điện thoại.":denied?"Phiên bị từ chối. Kiểm tra quyền ghép đôi trên PC.":"Kiểm tra Tailscale và phiên VPN trên PC.");
                }else if(running&&saved)search(p);
                status.setText("Mất kết nối · thử lại sau "+delay+" giây");
                schedule(delay*1000L);
            });}
        });
    }
    void disconnectTools(boolean denied){
        online=false;
        projectPanel.draw(null);desktop.stop();pad.stop();
        music.setChecked(false);
        QuickReply.disable();
        if(denied){
            pendingDraft=null;
            stopService(new Intent(this,ScreenService.class));
            studio.stop();
            clips.clear();
            library.stop();
            transfers.state(new JSONObject());
        }
        received.setText("");
        standby.disconnected();
        tools.setVisibility(View.GONE);
        code.setVisibility(View.GONE);
    }
    interface Operation{void execute(Peer p)throws Exception;}
    void runTransfer(Operation action){
        if(!online||peer==null)return;
        Peer p=peer;feedback.setText("Đang gửi / nhận…");
        io.execute(()->{
            boolean ok=true;try{action.execute(p);}catch(Exception e){ok=false;}
            String msg=ok?"Đã chuyển xong.":"Không chuyển được. Kiểm tra quyền, mạng và giới hạn 512 MiB / 64 KiB văn bản.";
            handler.post(()->{if(peer==p)feedback.setText(msg);});
        });
    }
    void clearShare(){pending.clear();pendingText="";sharedInfo.setText("");shared.setVisibility(View.GONE);}
    void readShare(Intent input){
        if(!Intent.ACTION_SEND.equals(input.getAction())&&!Intent.ACTION_SEND_MULTIPLE.equals(input.getAction()))return;
        if(!pending.isEmpty()||!pendingText.isEmpty()){
            new AlertDialog.Builder(this).setTitle("Thay nội dung đang chờ?")
                .setNegativeButton("Giữ lại",null)
                .setPositiveButton("Thay thế",(d,i)->{clearShare();readShare(input);}).show();
            return;
        }
        setIntent(input);
        clearShare();
        try{
            CharSequence text=input.getCharSequenceExtra(Intent.EXTRA_TEXT);
            if(text!=null)pendingText=text.toString();
            ClipData data=input.getClipData();
            if(data!=null&&data.getItemCount()>50){feedback.setText("Tối đa 50 mục mỗi lần. Hãy chọn lại.");return;}
            if(data!=null)for(int i=0;i<data.getItemCount()&&pending.size()<50;i++){
                Uri item=data.getItemAt(i).getUri();if(item!=null&&"content".equals(item.getScheme()))pending.add(item);
            }
            if(pending.isEmpty()&&Intent.ACTION_SEND.equals(input.getAction())){
                Uri item=input.getParcelableExtra(Intent.EXTRA_STREAM);
                if(item!=null&&"content".equals(item.getScheme()))pending.add(item);
            }
            if(pending.isEmpty()&&Intent.ACTION_SEND_MULTIPLE.equals(input.getAction())){
                java.util.ArrayList<Uri> list=input.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
                if(list!=null&&list.size()>50){feedback.setText("Tối đa 50 mục mỗi lần. Hãy chọn lại.");return;}
                if(list!=null)for(Uri item:list)if(item!=null&&"content".equals(item.getScheme())&&pending.size()<50)pending.add(item);
            }
            if(pending.isEmpty()&&pendingText.isEmpty())return;
            sharedInfo.setText("Nội dung chia sẻ · "+pending.size()+" file"+(pendingText.isEmpty()?"":" và văn bản")+"\nFile sẽ gửi đến PC đã kết nối khi xác nhận. Văn bản chỉ đưa vào bản nháp.");
            shared.setVisibility(View.VISIBLE);
        }catch(RuntimeException bad){clearShare();}
    }
    void confirmShare(){
        if(!online||peer==null||(!pending.isEmpty()&&!transfers.ready())||(!pendingText.isEmpty()&&!allowText&&pending.isEmpty())){
            sharedInfo.setText("Chưa kết nối hoặc thiếu quyền. Kiểm tra phiên Android trên PC.");return;
        }
        if(transfers.jobs.size()+pending.size()>50){feedback.setText("Hàng đợi đầy. Hãy xóa các mục đã xong trước.");return;}
        if(!pending.isEmpty()){
            Peer destination=peer;
            java.util.List<Uri> snapshot=new java.util.ArrayList<>(pending);
            io.execute(()->{
                StringBuilder names=new StringBuilder();
                for(Uri uri:snapshot){
                    String name=uri.getLastPathSegment();
                    try(Cursor c=getContentResolver().query(uri,new String[]{OpenableColumns.DISPLAY_NAME},null,null,null)){
                        if(c!=null&&c.moveToFirst())name=c.getString(0);
                    }catch(RuntimeException ignored){}
                    names.append(uri.getAuthority()).append(" · ").append(name).append("\n");
                }
                handler.post(()->{
                    if(isDestroyed()||!running||peer!=destination||!snapshot.equals(pending))return;
                    new AlertDialog.Builder(this).setTitle("Gửi tới "+destination.address+"?")
                        .setMessage(names.toString()).setNegativeButton("Hủy",null)
                        .setPositiveButton("Gửi",(d,i)->{
                            if(online&&peer==destination&&snapshot.equals(pending)&&transfers.ready()
                                &&transfers.jobs.size()+snapshot.size()<=50)submitShare();
                        }).show();
                });
            });
            return;
        }
        submitShare();
    }
    void submitShare(){
        for(Uri uri:pending)transfers.add(uri,false,null);
        if(allowText&&!pendingText.isEmpty())message.setText(pendingText);
        clearShare();
    }
    @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);readShare(intent);}
    @Override protected void onActivityResult(int request,int result,Intent data){
        super.onActivityResult(request,result,data);
        if(request==76){
            transfers.destinationResult(result==RESULT_OK&&data!=null?data.getData():null);
            return;
        }
        if(request==75){if(result==RESULT_OK&&data!=null)backup.choose(data.getData());return;}
        if(request==74){if(result==RESULT_OK&&data!=null)library.start(data.getData());return;}
        if(request==72){if(result==RESULT_OK&&data!=null)standby.photos(data);return;}
        if(request==61){
            if(result==RESULT_OK&&data!=null&&screenPeer!=null&&screenPeer==peer&&online){
                try{startForegroundService(new Intent(this,ScreenService.class).putExtra("consent",data)
                    .putExtra("quality",screenQuality).putExtra("target",screenTarget).putExtra("audio",screenAudio).putExtra("address",peer.address).putExtra("pin",peer.pin).putExtra("secret",peer.secret));}
                catch(RuntimeException e){feedback.setText("Không khởi động được chia sẻ. Hãy mở PhoneLink và xác nhận lại quyền.");}
            }
            screenPeer=null;screenTarget=null;
            return;
        }
        if(result!=RESULT_OK||data==null)return;
        if(request==2&&data.getClipData()!=null){
            ClipData list=data.getClipData();
            if(list.getItemCount()+transfers.jobs.size()>50){feedback.setText("Tối đa 50 mục trong hàng đợi. Hãy chọn lại.");return;}
            for(int i=0;i<list.getItemCount();i++)transfers.add(list.getItemAt(i).getUri(),false,null);
            return;
        }
        Uri uri=data.getData();if(uri==null)return;
        if(request==2||request==4)transfers.add(uri,request==4,null);
        if(request==5&&transfers.selected!=null){transfers.add(uri,false,transfers.selected);transfers.selected=null;}
        if(request==3)transfers.receiveLegacy(uri);
    }
    void stopSearch(){discovery.stop();}
    void search(Peer p){
        discovery.find(p,address->{
            if(peer==p&&!online&&running&&candidate.isEmpty()&&!Peer.overlay(p.address)){candidate=address;schedule(100);}
        });
    }
    void scan(){
        if(checkSelfPermission("android.permission.CAMERA")!=0){requestPermissions(new String[]{"android.permission.CAMERA"},1);return;}
        scanner=new Dialog(this);
        LinearLayout layout=new LinearLayout(this);layout.setOrientation(1);layout.setPadding(dp(12),dp(12),dp(12),dp(12));
        label(layout,"Quét QR ghép Android",18,Color.WHITE);
        SurfaceView preview=new SurfaceView(this);layout.addView(preview,new LinearLayout.LayoutParams(-1,dp(360)));
        button(layout,"Hủy",false,scanner::dismiss);scanner.setContentView(layout);
        scanner.setOnDismissListener(d->release());
        preview.getHolder().addCallback(new SurfaceHolder.Callback(){
            public void surfaceChanged(SurfaceHolder h,int f,int w,int v){}
            public void surfaceDestroyed(SurfaceHolder h){release();}
            public void surfaceCreated(SurfaceHolder h){
                try{
                    camera=Camera.open();Camera.Parameters params=camera.getParameters();
                    if(params.getSupportedFocusModes().contains("continuous-picture"))params.setFocusMode("continuous-picture");
                    Camera.Size best=null;for(Camera.Size sz:params.getSupportedPreviewSizes())if(sz.width<=1280&&(best==null||sz.width>best.width))best=sz;
                    if(best!=null)params.setPreviewSize(best.width,best.height);
                    camera.setParameters(params);camera.setDisplayOrientation(90);camera.setPreviewDisplay(h);camera.startPreview();frame();
                }catch(Exception e){scanner.dismiss();feedback.setText("Không mở được camera.");}
            }
        });
        scanner.show();scanner.getWindow().setLayout(-1,-2);
    }
    void release(){if(camera!=null){camera.release();camera=null;}}
    void frame(){
        if(camera==null)return;
        camera.setOneShotPreviewCallback((bytes,c)->{
            if(camera!=c||isDestroyed())return;
            Camera.Size size=c.getParameters().getPreviewSize();
            frames.execute(()->{
                try{
                    LuminanceSource src=new PlanarYUVLuminanceSource(bytes,size.width,size.height,0,0,size.width,size.height,false);
                    String qr=new QRCodeReader().decode(new BinaryBitmap(new HybridBinarizer(src))).getText();
                    handler.post(()->{if(camera==c){scanner.dismiss();join(qr);}});
                }catch(Exception e){handler.postDelayed(()->{if(camera==c)frame();},100);}
            });
        });
    }
    @Override public void onRequestPermissionsResult(int id,String[] permissions,int[] results){
        super.onRequestPermissionsResult(id,permissions,results);
        if(id==81){feedback.setText("Chọn lại Camera & mic khi đã cấp quyền.");return;}
        if(id==62){
            if(results.length>0&&results[0]==0)chooseScreen(true);
            else feedback.setText("Quyền âm thanh bị từ chối. Có thể chọn Chỉ hình ảnh.");
            return;
        }
        if(id==4){
            if(results.length>0&&results[0]==0)live.startBackground();
            else live.showNotificationHelp();
            return;
        }
        if(id==1&&results.length>0&&results[0]==0)scan();else feedback.setText("Cần quyền camera để quét QR.");
    }
}