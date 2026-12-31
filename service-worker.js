self.addEventListener("push",event=>{
  let data={title:"มีโพสต์อิทใหม่ 💌",body:"มีข้อความจากคนในบ้าน",url:"./"};
  try{if(event.data)data={...data,...event.data.json()};}catch{}
  event.waitUntil(self.registration.showNotification(data.title,{
    body:data.body,
    icon:"./icons/family-care-192.png",
    badge:"./icons/family-care-192.png",
    tag:data.tag||"family-care-message",
    renotify:!!data.renotify,
    data:{url:data.url||"./"}
  }));
});
self.addEventListener("notificationclick",event=>{
  event.notification.close();
  const url=new URL(event.notification.data?.url||"./",self.location.origin).href;
  event.waitUntil((async()=>{
    const clientsList=await clients.matchAll({type:"window",includeUncontrolled:true});
    for(const client of clientsList){
      if(client.url.startsWith(self.location.origin)){await client.focus();client.navigate(url);return;}
    }
    await clients.openWindow(url);
  })());
});
self.addEventListener("notificationclose",()=>{});
