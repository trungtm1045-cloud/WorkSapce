// Parser-blocking: only a fixed, supported locale may be inserted here.
(()=>{
 let lang;
 try{lang=localStorage.getItem("workspace.language")}catch{}
 const valid=s=>["vi","en","ja","zh"].includes(s);
 if(!valid(lang))lang=navigator.language?.toLowerCase().split(/[-_]/)[0];
 if(!valid(lang))lang="en";
 document.write('<script src="locales/'+lang+'.js"><\/script>');
})();