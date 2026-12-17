package com.modozu.phonelink;
import java.net.URI;
import java.util.Locale;

final class Developer {
    static boolean browserUrl(String text){
        try{
            URI u=new URI(text);
            String scheme=u.getScheme().toLowerCase(Locale.ROOT);
            return (scheme.equals("http")||scheme.equals("https"))&&u.getHost()!=null
                &&u.getRawUserInfo()==null&&u.getRawFragment()==null
                &&u.getPort()!=0&&u.getPort()<=65535&&text.length()<=8192
                &&text.chars().noneMatch(c->Character.isISOControl(c)||Character.isWhitespace(c)||c=='\\');
        }catch(Exception bad){return false;}
    }
}