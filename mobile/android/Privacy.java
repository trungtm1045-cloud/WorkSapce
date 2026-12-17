package com.modozu.phonelink;

import java.util.Locale;
final class Privacy {
    static boolean updateAllowed(String pkg,long installed,long next,String currentSigner,String packagedSigner,String manifestSigner){
        return "com.modozu.phonelink".equals(pkg)&&next>installed&&installed>0&&currentSigner!=null&&
            currentSigner.matches("[0-9a-f]{64}")&&currentSigner.equalsIgnoreCase(packagedSigner)&&currentSigner.equalsIgnoreCase(manifestSigner);
    }
    static boolean validReply(String text){
        if(text==null||text.trim().isEmpty()||text.length()>500)return false;
        return text.codePoints().noneMatch(c->Character.isISOControl(c)&&c!='\n');
    }
    static String preview(String title,String body,boolean allowed,boolean visible,boolean locked){
        if(!allowed||!visible||locked)return "";
        String s=(title+" "+body).replaceAll("[\\p{Cc}\\p{Cf}]"," ").trim();
        String lower=s.toLowerCase(Locale.ROOT);
        for(String word:new String[]{"otp","password","mật khẩu","passcode","security code","xác thực","verification","đăng nhập","transaction","giao dịch","số dư","balance","login","://","@","pin code","mã bảo mật"})
            if(lower.contains(word))return "";
        if(s.codePoints().filter(Character::isDigit).count()>=3)return "";
        return limit(s,140);
    }
    static String limit(String s,int n){return s.substring(0,s.offsetByCodePoints(0,Math.min(n,s.codePointCount(0,s.length()))));}
}