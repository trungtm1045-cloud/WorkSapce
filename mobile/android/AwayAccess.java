package com.modozu.phonelink;

import android.hardware.biometrics.*;
import android.os.*;
import android.security.keystore.*;
import android.util.Base64;
import android.view.View;
import android.widget.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.util.Locale;
import org.json.JSONObject;

final class AwayAccess {
    static final String ALIAS="PhoneLink.Desktop.Away.v1";
    final DesktopViewer viewer;
    final Main app;
    final Button action,revoke;
    final TextView info;
    boolean armed,control;
    CancellationSignal pending;
    AwayAccess(DesktopViewer v){
        viewer=v;app=v.app;
        info=app.label(v.card,"",14,app.muted);
        action=app.button(v.card,"Chuẩn bị truy cập khi vắng mặt",false,()->begin(false));
        revoke=app.button(v.card,"Thu hồi truy cập",false,()->begin(true));
        state(null);
    }
    void state(JSONObject lease){
        boolean supported=lease!=null&&Build.VERSION.SDK_INT>=30;
        boolean active=supported&&lease.optBoolean("armed");
        if(armed!=active||!supported){cancel();info.setText("");}
        armed=active;control=active&&lease.optBoolean("control");
        action.setVisibility(supported?View.VISIBLE:View.GONE);
        revoke.setVisibility(armed?View.VISIBLE:View.GONE);
        action.setText(armed?"Xác minh và kết nối · "+(control?"Điều khiển":"Chỉ xem")+" · "+lease.optInt("seconds")+" s":"Chuẩn bị truy cập khi vắng mặt");
        viewer.status.setText(armed?"Đã cấp quyền có thời hạn":"Chỉ xem • Cần duyệt trên PC");
    }
    void cancel(){
        CancellationSignal old=pending;pending=null;
        if(old!=null)old.cancel();
        viewer.quality.setEnabled(true);
        action.setEnabled(true);revoke.setEnabled(true);
    }
    void begin(boolean stop){
        if(Build.VERSION.SDK_INT<30||pending!=null||viewer.current!=null||!app.running||!app.online||app.peer==null)return;
        viewer.quality.setEnabled(false);
        action.setEnabled(false);revoke.setEnabled(false);info.setText("");
        pending=new CancellationSignal();
        new Attempt().run(stop);
    }
    final class Attempt {
        final CancellationSignal signal=pending;
        final Peer pc=new Peer();
        final int level=viewer.quality.getSelectedItemPosition();
        final boolean input=control,connecting=armed;
        Attempt(){
            Peer p=app.peer;pc.address=p.address;pc.pin=p.pin;pc.key=p.key;pc.secret=p.secret;
        }
        boolean valid(){
            return pending==signal&&app.running&&app.online&&app.peer!=null&&pc.key.equals(app.peer.key)&&pc.pin.equals(app.peer.pin)&&viewer.current==null;
        }
        void finish(String msg){
            app.handler.post(()->{if(pending==signal){if(valid())info.setText(msg);cancel();}});
        }
        String send(String op,String data,String field)throws Exception{
            if(signal.isCanceled())throw new InterruptedException();
            JSONObject result=pc.desktopAction("away/"+op,pc.key,data);
            return field==null?"":result.getString(field);
        }
        void run(boolean stop){
            viewer.commands.execute(()->{
                try{
                    if(stop){send("revoke","1",null);finish("Đã thu hồi");return;}
                    if(app.getSystemService(BiometricManager.class).canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG)!=BiometricManager.BIOMETRIC_SUCCESS){
                        finish("Cần thiết lập sinh trắc học mạnh trên điện thoại.");return;
                    }
                    KeyStore store=KeyStore.getInstance("AndroidKeyStore");store.load(null);
                    if(!connecting){
                        if(!store.containsAlias(ALIAS)){
                            KeyPairGenerator gen=KeyPairGenerator.getInstance("EC","AndroidKeyStore");
                            gen.initialize(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_SIGN)
                                .setAlgorithmParameterSpec(new ECGenParameterSpec("secp256r1"))
                                .setDigests(KeyProperties.DIGEST_SHA256).setUserAuthenticationRequired(true)
                                .setUserAuthenticationParameters(0,KeyProperties.AUTH_BIOMETRIC_STRONG)
                                .setInvalidatedByBiometricEnrollment(true).build());
                            gen.generateKeyPair();
                        }
                        byte[] raw=AwayProtocol.encode((ECPublicKey)store.getCertificate(ALIAS).getPublicKey());
                        String code=Peer.hex(MessageDigest.getInstance("SHA-256").digest(raw)).substring(0,10).toUpperCase(Locale.ROOT);
                        if(!code.equals(send("enroll",Base64.encodeToString(raw,Base64.NO_WRAP),"code")))throw new SecurityException();
                        finish("Nhập mã trên PC trong 2 phút · "+code);return;
                    }
                    String challenge=send("challenge",Integer.toString(level),"challenge");
                    if(!AwayProtocol.accepts(challenge,input,level))throw new SecurityException();
                    Signature signing=Signature.getInstance("SHA256withECDSA");
                    signing.initSign((PrivateKey)store.getKey(ALIAS,null));
                    app.handler.post(()->prompt(challenge,signing));
                }catch(KeyPermanentlyInvalidatedException e){
                    try{KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);ks.deleteEntry(ALIAS);}catch(Exception ignored){}
                    finish("Khóa đã thay đổi. Thu hồi và cấp lại quyền trên PC.");
                }catch(Exception e){finish("Không thể xác minh. Kiểm tra kết nối và quyền trên PC.");}
            });
        }
        void prompt(String challenge,Signature signing){
            if(!valid()){finish("");return;}
            try{
                new BiometricPrompt.Builder(app).setTitle("PhoneLink · "+pc.address)
                    .setSubtitle(input?"Xem và điều khiển PC":"Chỉ xem màn hình PC")
                    .setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_STRONG)
                    .setNegativeButton("Hủy",app.getMainExecutor(),(d,w)->finish("Đã hủy"))
                    .build().authenticate(new BiometricPrompt.CryptoObject(signing),signal,app.getMainExecutor(),new BiometricPrompt.AuthenticationCallback(){
                        @Override public void onAuthenticationError(int error,CharSequence message){finish(message.toString());}
                        @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result){
                            if(!valid()){finish("");return;}
                            viewer.commands.execute(()->{
                                try{
                                    Signature sig=result.getCryptoObject().getSignature();
                                    sig.update(challenge.getBytes(StandardCharsets.UTF_8));
                                    String id=send("open",Base64.encodeToString(sig.sign(),Base64.NO_WRAP),"id");
                                    app.handler.post(()->{if(valid()){cancel();viewer.start(id);}else finish("");});
                                }catch(Exception e){finish("Xác minh hết hạn hoặc bị từ chối. Hãy thử lại.");}
                            });
                        }
                    });
            }catch(Exception e){finish("Không mở được xác minh sinh trắc học.");}
        }
    }
}
