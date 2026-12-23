package com.modozu.phonelink;
import android.content.*;
import android.security.keystore.*;
import java.security.*;
import javax.crypto.*;
import javax.crypto.spec.GCMParameterSpec;
import android.util.Base64;
import org.json.JSONObject;

final class Vault {
    static final String ALIAS="PhoneLink.device.v1";
    final SharedPreferences prefs;
    Vault(Context ctx){prefs=ctx.getSharedPreferences("pair",Context.MODE_PRIVATE);}
    private SecretKey key()throws Exception{
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);
        if(ks.containsAlias(ALIAS))return (SecretKey)ks.getKey(ALIAS,null);
        KeyGenerator g=KeyGenerator.getInstance("AES","AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return g.generateKey();
    }
    void save(Peer p)throws Exception{
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key());
        p.remember(p.address);
        byte[] b=new JSONObject().put("lan",p.lanAddress).put("vpn",p.vpnAddress).put("address",p.address).put("pin",p.pin).put("secret",p.secret).toString().getBytes("UTF-8");
        if(!prefs.edit().putString("iv",Base64.encodeToString(c.getIV(),2)).putString("data",Base64.encodeToString(c.doFinal(b),2)).commit())throw new java.io.IOException();
    }
    Peer load()throws Exception{
        if(!prefs.contains("data"))return null;
        Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,Base64.decode(prefs.getString("iv",""),2)));
        JSONObject d=new JSONObject(new String(c.doFinal(Base64.decode(prefs.getString("data",""),2)),"UTF-8"));
        Peer p=new Peer();p.address=d.getString("address");p.pin=d.getString("pin");p.secret=d.getString("secret");
        String lan=d.optString("lan",""),vpn=d.optString("vpn","");
        if(Peer.lan(lan))p.lanAddress=lan;
        if(Peer.overlay(vpn))p.vpnAddress=vpn;
        p.remember(p.address);return p;
    }
    void forget(){prefs.edit().clear().commit();try{KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);ks.deleteEntry(ALIAS);ks.deleteEntry(AwayAccess.ALIAS);}catch(Exception ignored){}}
}