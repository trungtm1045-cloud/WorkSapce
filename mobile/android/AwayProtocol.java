package com.modozu.phonelink;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECPoint;
final class AwayProtocol {
    static byte[] encode(ECPublicKey key){
        ECPoint p=key.getW();
        byte[] out=new byte[65];out[0]=4;
        coordinate(out,33,p.getAffineX().toByteArray());
        coordinate(out,65,p.getAffineY().toByteArray());
        return out;
    }
    private static void coordinate(byte[] out,int end,byte[] value){
        int n=Math.min(32,value.length);
        System.arraycopy(value,value.length-n,out,end-n,n);
    }
    static boolean accepts(String text,boolean control,int level){
        return level>=0&&level<=5&&text.matches("PhoneLink-Away-v1[|][a-f0-9]{32}[|][a-f0-9]{32}[|]"+(control?"control":"view")+"[|]"+level);
    }
}
