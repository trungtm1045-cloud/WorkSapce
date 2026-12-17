package com.modozu.phonelink;
import android.app.*;
import android.content.*;
import android.content.pm.*;
import android.os.Build;
import android.provider.Settings;
import android.widget.*;
import android.view.View;
import java.util.*;

final class LivePanel {
    final Main a;
    final LinearLayout panel;
    final TextView state;
    final Button background,notifications,apps,preview,reply;
    final SharedPreferences prefs;
    boolean waitingForAccess,restoreAttempted;
    void restoreBackground(){
        if(restoreAttempted||!a.running||!a.saved||!a.online||Live.service!=null
            ||!prefs.getBoolean("background",false)||!LinkService.allowed(a))return;
        restoreAttempted=true;
        startBackground();
    }
    LivePanel(Main activity){
        a=activity;prefs=Live.settings(a);
        panel=a.box(a.page);a.label(panel,"Đồng bộ với máy tính",18,a.mint);
        state=a.label(panel,"",14,a.muted);
        background=a.button(panel,"Bật chạy nền",false,this::toggle);
        a.button(panel,"Kiểm tra quyền và kết nối",false,this::diagnostics);
        notifications=a.button(panel,"Bật đồng bộ thông báo",false,this::notifications);
        apps=a.button(panel,"Chọn ứng dụng",false,this::choose);
        preview=a.button(panel,"",false,()->{
            if(prefs.getBoolean("preview",false)){set("preview",false);return;}
            new AlertDialog.Builder(a).setTitle("Cho phép xem trước?")
                .setMessage("Chỉ gửi nội dung thông báo công khai khi máy mở khóa. Bộ lọc không nhận diện được mọi thông tin nhạy cảm. Không chọn ứng dụng ngân hàng hay bảo mật.")
                .setPositiveButton("Bật",(d,i)->set("preview",true)).setNegativeButton("Hủy",null).show();
        });
        reply=a.button(panel,"Cho phép trả lời từ PC",false,()->QuickReply.toggle(a));
        a.label(panel,"Mức pin gửi khi kết nối. Mặc định chỉ hiện tên ứng dụng. Chạy nền cập nhật pin, thông báo và trạng thái project đã chọn, không truyền file nền.",13,a.muted);
        panel.setVisibility(View.GONE);
    }
    void set(String key,boolean value){
        if(!value)QuickReply.disable();
        prefs.edit().putBoolean(key,value).apply();Live.changed();refresh();
    }
    void refresh(){
        boolean bg=Live.service!=null;
        panel.setVisibility(a.saved||bg?View.VISIBLE:View.GONE);
        boolean on=prefs.getBoolean("on",false),access=Alerts.access(a);

        int count=Live.selected(a).size();
        state.setText((bg?"Đang chạy nền":"Chỉ khi mở ứng dụng")+" · "+(!Live.serverAllows?"Bấm Bật nhận trên PC":!on?"Đồng bộ thông báo đang tắt":!access?"Thiếu quyền truy cập thông báo":count==0?"Chưa chọn ứng dụng":Alerts.current==null?"Đang chờ hệ thống":"Đã chọn "+count+" ứng dụng"));
        boolean opted=prefs.getBoolean("background",false);
        background.setText(bg?"Dừng chạy nền":opted?"Tắt tự khôi phục chạy nền":"Bật chạy nền");
        background.setEnabled(bg||opted||a.saved&&a.online&&Live.pc!=null);
        notifications.setText(on?"Tắt đồng bộ thông báo":"Bật đồng bộ thông báo");
        apps.setVisibility(on?View.VISIBLE:View.GONE);preview.setVisibility(on?View.VISIBLE:View.GONE);
        apps.setText("Chọn ứng dụng ("+count+")");
        boolean available=on&&access&&count>0&&a.allowText&&a.online&&Live.serverAllows&&prefs.getBoolean("preview",false);
        if(!available)QuickReply.disable();
        reply.setVisibility(available?View.VISIBLE:View.GONE);
        reply.setText(QuickReply.enabled()?"Tắt trả lời từ PC":"Cho phép trả lời từ PC");
        preview.setText(prefs.getBoolean("preview",false)?"Ẩn nội dung xem trước":"Cho phép xem trước");
    }
    void resumed(){
        restoreAttempted=false;
        if(waitingForAccess){
            waitingForAccess=false;
            if(Alerts.access(a)){set("on",true);if(Live.selected(a).isEmpty())choose();}
            else a.feedback.setText("Chưa cấp quyền đọc thông báo. Đồng bộ pin vẫn hoạt động.");
        }
        refresh();
    }
    void diagnostics(){
        NotificationManager manager=a.getSystemService(NotificationManager.class);
        boolean blocked=Build.VERSION.SDK_INT>=28&&a.getSystemService(ActivityManager.class).isBackgroundRestricted();
        String summary="Thông báo kết nối · "+(!manager.areNotificationsEnabled()?"Chưa cho phép":LinkService.allowed(a)?"Đã bật":"Kênh đang tắt")
            +"\nChạy nền · "+(Live.service==null?"Đang tắt":Live.failures>0?"Đang nối lại":"Đang bật")
            +"\nGiới hạn nền · "+(blocked?"Android đang hạn chế":"Không phát hiện")
            +"\nĐọc thông báo · "+(Alerts.access(a)?"Đã cấp":"Tùy chọn, chưa cấp")
            +"\nChạm và vuốt · "+(TouchService.instance==null?"Tùy chọn, chưa bật":"Đã bật dịch vụ")
            +"\n\nChỉ cần thông báo kết nối để chạy nền. Nếu hệ thống chặn quyền nhạy cảm, giữ nguyên bảo vệ và dùng các chức năng còn lại.";
        new AlertDialog.Builder(a).setTitle("Quyền PhoneLink").setMessage(summary)
            .setNegativeButton("Đóng",null).setPositiveButton("Cài đặt thông báo",(d,i)->openNotifications()).show();
    }
    void openNotifications(){
        Intent intent=new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,a.getPackageName());
        if(a.getSystemService(NotificationManager.class).areNotificationsEnabled()&&!LinkService.allowed(a)){
            intent.setAction(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_CHANNEL_ID,LinkService.CHANNEL);
        }
        try{a.startActivity(intent);}catch(RuntimeException e){a.feedback.setText("Không mở được cài đặt thông báo.");}
    }
    void showNotificationHelp(){
        new AlertDialog.Builder(a).setTitle("Chưa bật chạy nền")
            .setMessage("PhoneLink cần hiện thông báo kết nối có nút Dừng. Quyền này không cho phép đọc thông báo từ ứng dụng khác.")
            .setNegativeButton("Để sau",null).setPositiveButton("Cài đặt thông báo",(d,i)->openNotifications()).show();
    }
    void toggle(){
        if(Live.service!=null||prefs.getBoolean("background",false)){
            LinkService.disable(a);a.handler.postDelayed(this::refresh,500);return;
        }
        new AlertDialog.Builder(a).setTitle("Duy trì kết nối khi tắt màn hình?")
            .setMessage("Đồng bộ mức pin, trạng thái dự án và các thông báo đã chọn với PC đã ghép. PhoneLink sẽ hiện thông báo có nút Dừng, tự nối lại khi có mạng và có thể được Android khôi phục sau khi thiếu bộ nhớ. Tệp đã chọn tiếp tục truyền khi thu nhỏ nếu bật tùy chọn trong hàng đợi. Không chia sẻ màn hình hay điều khiển khi khóa máy.")
            .setPositiveButton("Bật chạy nền",(d,i)->requestBackground()).setNegativeButton("Hủy",null).show();
    }
    void requestBackground(){
        if(Build.VERSION.SDK_INT>=33&&a.checkSelfPermission("android.permission.POST_NOTIFICATIONS")!=PackageManager.PERMISSION_GRANTED){
            a.requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"},4);return;
        }
        startBackground();
    }
    void startBackground(){
        if(Live.service!=null||Live.pc==null||!a.saved||!a.online)return;
        if(!LinkService.allowed(a)){showNotificationHelp();return;}
        try{a.startForegroundService(new Intent(a,LinkService.class).setAction("start"));a.handler.postDelayed(this::refresh,500);}
        catch(RuntimeException error){a.feedback.setText("Không thể chạy nền. Kiểm tra quyền thông báo và giới hạn pin.");}
    }
    void notifications(){
        if(prefs.getBoolean("on",false)){waitingForAccess=false;set("on",false);return;}
        new AlertDialog.Builder(a).setTitle("Chia sẻ thông báo với PC?")
            .setMessage("Android cấp quyền đọc thông báo toàn hệ thống. PhoneLink chỉ chuyển thông báo của ứng dụng bạn chọn qua kết nối đã ghép. Có thể thu hồi trong Cài đặt Android.")
            .setPositiveButton("Tiếp tục",(d,i)->{
                if(!Alerts.access(a)){
                    waitingForAccess=true;
                    try{a.startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));}
                    catch(RuntimeException e){waitingForAccess=false;set("on",false);a.feedback.setText("Android chặn truy cập thông báo. Vẫn có thể dùng đồng bộ pin và trạng thái dự án.");}
                }else {set("on",true);choose();}
            }).setNegativeButton("Hủy",null).show();
    }
    void choose(){
        final Set<String> selected=Live.selected(a);
        PackageManager pm=a.getPackageManager();
        TreeMap<String,String> sorted=new TreeMap<>(String.CASE_INSENSITIVE_ORDER);
        HashSet<String> seen=new HashSet<>();
        a.mediaFiles.execute(()->{
            for(ResolveInfo r:pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER),0)){
                String pkg=r.activityInfo.packageName;
                if(pkg.equals(a.getPackageName())||!seen.add(pkg))continue;
                sorted.put(r.loadLabel(pm)+"\n"+pkg,pkg);
            }
            for(String pkg:selected)if(seen.add(pkg))sorted.put(pkg,pkg);
            String[] names=sorted.keySet().toArray(new String[0]);
            String[] keys=sorted.values().toArray(new String[0]);
            boolean[] checked=new boolean[keys.length];
            for(int i=0;i<keys.length;i++)checked[i]=selected.contains(keys[i]);
            a.handler.post(()->{
            if(a.isDestroyed()||!a.running)return;
            new AlertDialog.Builder(a).setTitle("Ứng dụng được chia sẻ")
                .setMultiChoiceItems(names,checked,(d,i,on)->checked[i]=on)
                .setPositiveButton("Lưu",(d,i)->{
                    Set<String> changed=new HashSet<>();
                    for(int k=0;k<keys.length;k++)if(checked[k])changed.add(keys[k]);
                    QuickReply.disable();prefs.edit().putStringSet("apps",changed).apply();Live.changed();refresh();
                }).setNegativeButton("Hủy",null).show();
            });
        });
    }
}