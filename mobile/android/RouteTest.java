package com.modozu.phonelink;

import java.io.IOException;
import java.security.cert.CertificateException;

public final class RouteTest {
    static void check(boolean ok){if(!ok)throw new AssertionError();}
    static byte[] frame(int n,byte...body)throws Exception{
        java.io.ByteArrayOutputStream b=new java.io.ByteArrayOutputStream();
        new java.io.DataOutputStream(b).writeInt(n);b.write(body);
        return Peer.desktopFrame(new java.io.DataInputStream(new java.io.ByteArrayInputStream(b.toByteArray())));
    }
    public static void main(String[] args)throws Exception{
        String msg="PhoneLink-Away-v1|0123456789abcdef0123456789abcdef|0123456789abcdef0123456789abcdef|view|3";
        check(AwayProtocol.accepts(msg,false,3));
        check(!AwayProtocol.accepts(msg,true,3)&&!AwayProtocol.accepts(msg,false,2));
        check(!AwayProtocol.accepts(msg+"x",false,3)&&!AwayProtocol.accepts(msg.replace("view","admin"),false,3));
        java.security.KeyPairGenerator gen=java.security.KeyPairGenerator.getInstance("EC");
        gen.initialize(new java.security.spec.ECGenParameterSpec("secp256r1"));
        java.security.PublicKey pub=gen.generateKeyPair().getPublic();
        byte[] encoded=pub.getEncoded();
        check(java.util.Arrays.equals(AwayProtocol.encode((java.security.interfaces.ECPublicKey)pub),java.util.Arrays.copyOfRange(encoded,encoded.length-65,encoded.length)));
        check(frame(0)==null);
        long[] header=new long[2];
        byte[] packet={0,0,0,4,2,0,0,1,2,-1,-40,-1,-39};
        check(Peer.desktopFrame(new java.io.DataInputStream(new java.io.ByteArrayInputStream(packet)),header).length==4);
        check(header[0]==2&&header[1]==258);
        Peer.DesktopBuffer buffer=new Peer.DesktopBuffer();
        byte[] frames={0,0,0,6,-1,-40,1,2,-1,-39,0,0,0,0,0,0,0,4,-1,-40,-1,-39,0,0,0,4,-1,-40,1,2};
        java.io.DataInputStream source=new java.io.DataInputStream(new java.io.ByteArrayInputStream(frames));
        check(buffer.read(source,null)==6);
        byte[] first=buffer.data;
        check(buffer.read(source,null)==0&&buffer.read(source,null)==4&&first==buffer.data);
        try{buffer.read(source,null);throw new AssertionError();}catch(IOException expected){}
        packet[4]=4;
        try{Peer.desktopFrame(new java.io.DataInputStream(new java.io.ByteArrayInputStream(packet)),header);throw new AssertionError();}catch(IOException expected){}
        for(int dpi:new int[]{100,125,150})for(boolean rotated:new boolean[]{true,false})for(int scale:new int[]{1,2,5}){
            int w=8*dpi,h=12*dpi;
            float ratio=scale*Math.min((float)w/(rotated?1080:1920),(float)h/(rotated?1920:1080));
            for(int u=0;u<=10;u++)for(int v=0;v<=10;v++){
                float a=(u-5)*192,b=(v-5)*108;
                int[] p=DesktopGeometry.point(w/2f+12+ratio*(rotated?-b:a),h/2f-25+ratio*(rotated?a:b),
                    w,h,1920,1080,12,-25,scale,rotated);
                check(p!=null&&p[0]==u*1000&&p[1]==v*1000);
            }
        }
        check(DesktopGeometry.point(0,0,1080,1920,1920,1080,0,0,1,false)==null);
        check(DesktopGeometry.clamp(-1)==0&&DesktopGeometry.clamp(10001)==10000);
        check(frame(4,(byte)255,(byte)216,(byte)255,(byte)217).length==4);
        for(int n:new int[]{-1,1,3,4,5,2097153}){
            try{frame(n,new byte[4]);throw new AssertionError("invalid jpeg");}catch(IOException expected){}
        }
        String lan="192.168.2.4:5244",vpn="100.64.2.3:5245";
        Peer a=new Peer();a.secret="test";a.pin="cert";a.address=lan;a.remember(lan);
        check(Peer.endpoint(lan)&&!Peer.endpoint(vpn));
        Peer.vpn=()->true;
        check(Peer.endpoint(vpn)&&Peer.endpoint("100.127.255.255:65535"));
        for(String s:new String[]{"100.128.1.1:1","100.63.0.1:1","100.64.256.1:2","100.64.0.1:0","100.64.0.1:65536","100.64.01.1:32","example.org:1234"})
            check(!Peer.endpoint(s));
        a.address=vpn;a.remember(vpn);
        Peer b=new Peer();b.pin=a.pin;b.secret=a.secret;b.inheritRoutes(a);
        check(lan.equals(b.lanAddress)&&vpn.equals(b.vpnAddress));
        Peer c=new Peer();c.pin="other";c.secret=a.secret;c.inheritRoutes(a);
        check(c.lanAddress.isEmpty()&&c.vpnAddress.isEmpty());
        c.pin=a.pin;c.secret="other";c.inheritRoutes(a);check(c.vpnAddress.isEmpty());
        Peer.vpn=()->false;
        check(!Peer.endpoint(a.address)&&Peer.endpoint(a.lanAddress));
        check(Peer.certificateError(new IOException(new CertificateException())));
        check(!Peer.certificateError(new IOException("timeout")));
        for(int i=1;i<=6;i++)check(LinkPolicy.vpnPaused(i)==(i>5));
        System.out.println("PASS 2178 geometry cases, desktop framing, routes, isolation, VPN bounds, pin errors, retry budget");
    }
}
