const mimeX='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
function panel(id,title,html){
 const d=document.createElement('dialog');d.id=id;d.className='reportPanel newPanel';d.setAttribute('aria-label',title);
 d.innerHTML='<div class="line"><h2>'+title+'</h2><button aria-label="Đóng" class="closeBtn">✕</button></div>'+html;
 d.querySelector('.closeBtn').onclick=()=>d.close();document.body.append(d);return d
}
const dup=panel('dup','Ảnh trùng','<p id="dupInfo"></p><div class="line"><img id="oldPic"><img id="newPic"></div><button class="go" id="chooseOther">Chọn ảnh khác</button><button id="keepBoth">Vẫn sử dụng</button>');
const editor=panel('editor','Căn ảnh ngang 4:3','<div id="cropBox"><img id="cropSource" draggable="false"><div id="cropGuide"></div></div><label for="offsetY">Kéo ảnh lên hoặc xuống</label><input id="offsetY" type="range" min="0" max="100"><button class="go" id="applyCrop">Dùng ảnh 4:3</button><button id="useOriginal">Giữ ảnh gốc</button>');
async function stampPhoto(img,name,when,pos){
 const c=document.createElement('canvas'),w=img.naturalWidth,h=img.naturalHeight;
 const crop=pos!=null&&w<=h,sw=w,sh=crop?sw*3/4:h;
 const scale=Math.min(1,2000/Math.max(sw,sh));
 c.width=crop?Math.max(4,4*Math.round(sw*scale/4)):Math.max(1,Math.round(sw*scale));c.height=crop?c.width*3/4:Math.max(1,Math.round(sh*scale));
 const ctx=c.getContext('2d');ctx.drawImage(img,0,crop?Math.round((h-sh)*pos):0,sw,sh,0,0,c.width,c.height);
 drawReportStamp(ctx,await reportLogo,name,when);return c.toDataURL('image/jpeg',.88)
}
async function appendImage(file,i,when){
 const a=state.areas[i];
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
 const match=state.areas.find(x=>x!==a&&x.sources?.some(s=>s?.hash===hash));
 if(match){
  const url=URL.createObjectURL(file);
  $('oldPic').src=match.photos[match.sources.findIndex(s=>s?.hash===hash)];$('newPic').src=url;
  $('dupInfo').textContent='Ảnh này đã được dùng ở '+match.name+'. Vẫn thêm vào '+a.name+'?';
  const keep=await new Promise(resolve=>{dup.returnValue='';dup.onclose=()=>resolve(dup.returnValue==='keep');$('chooseOther').onclick=()=>dup.close('no');$('keepBoth').onclick=()=>dup.close('keep');dup.showModal()});
  URL.revokeObjectURL(url);if(!keep)return false;
 }
 const info={hash},photo=await shrink(file,a.name,when,info);
 a.sources||=[];a.photoTimes||=[];
 const j=a.photos.length;a.sources[j]=info;a.photoTimes[j]=when?.toISOString()||null;a.photos.push(photo);return true
}
function editCrop(i,j){
 const a=state.areas[i],s=a.sources[j],img=$('cropSource'),range=$('offsetY'),guide=$('cropGuide');
 const url=URL.createObjectURL(s.original);
 range.value=Math.round((s.pos??.5)*100);
 function move(){const h=.75*img.naturalWidth/img.naturalHeight;guide.style.height=h*100+'%';guide.style.top=(1-h)*range.value+'%'}
 img.onload=move;img.src=url;range.oninput=move;
 const box=$('cropBox');let start,initial;
 box.onpointerdown=e=>{start=e.clientY;initial=+range.value;box.setPointerCapture(e.pointerId)};
 box.onpointermove=e=>{if(box.hasPointerCapture(e.pointerId)){range.value=initial+100*(e.clientY-start)/Math.max(1,img.height-guide.offsetHeight);move()}};
 editor.onclose=()=>URL.revokeObjectURL(url);
 async function apply(pos){
  try{await img.decode();const updated=await stampPhoto(img,a.name,new Date(a.photoTimes[j]),pos);s.pos=pos;a.photos[j]=updated;render(i);editor.close();if(!await persist())alert('Chưa lưu được khung ảnh. Hãy kiểm tra dung lượng máy.')}catch(e){alert(e.message)}
 }
 $('applyCrop').onclick=()=>apply(+range.value/100);$('useOriginal').onclick=()=>apply(null);editor.showModal()
}
const review=panel('review','Xem trước báo cáo','<div class="scroll" id="summary"></div><button class="go" id="sendNow">Hoàn thành và gửi báo cáo</button>');
const archive=panel('archive','Lịch sử báo cáo','<div class="line">Giữ lịch sử <select id="days" style="width:auto"><option value="7">7 ngày</option><option value="30">30 ngày</option></select></div><small>Hết hạn sẽ tự xóa lịch sử khi mở app. File đã tải vẫn được giữ.</small><div class="scroll" id="records"></div>');
const view=panel('view','Báo cáo đã lưu','<div class="scroll" id="past"></div><div class="line"><button id="exportAgain">Tải về máy</button><button class="go" id="sendAgain">Chia sẻ</button></div>');
function summary(s,live){
 return '<div class="line"><b>'+esc(s.reported)+' · '+esc(s.department)+'</b>'+(live?'<button id="fixInfo">Sửa</button>':'')+'</div><p>'+s.date.split('-').reverse().join('/')+'</p><p class="stat">✓ '+s.areas.filter(a=>a.photos.length).length+'/'+s.areas.length+' khu vực · '+s.areas.reduce((k,a)=>k+a.photos.length,0)+' ảnh</p><h3>Ghi chú cần xem lại</h3>'+
 (s.areas.map((a,i)=>a.note?.trim()?'<div class="reviewRow"><b>'+esc(a.name)+'</b><p>'+esc(a.note)+'</p>'+(live?'<button data-note="'+i+'">Sửa ghi chú</button>':'')+'</div>':'').join('')||'<p>Không có ghi chú.</p>')+
 '<details><summary>Chi tiết các khu vực</summary>'+s.areas.map((a,i)=>'<div class="reviewRow"><b>'+(i+1)+'. '+esc(a.name)+'</b><p>'+esc(a.first)+'<br>'+esc(a.second)+'</p>'+(live?'<button data-area="'+i+'">Xem và sửa · '+a.photos.length+' ảnh</button>':'<img loading="lazy" id="pastImg'+i+'">')+'</div>').join('')+'</details>'
}
function preview(){
 if(savingCameraPhoto||busy)return;
 if(!state.reported||!validateShiftInfo()){showPage(1);return}
 $('summary').innerHTML=summary(state,true);$('fixInfo').onclick=()=>{review.close();showPage(1)};
 for(const b of review.querySelectorAll('[data-note],[data-area]'))b.onclick=()=>{review.close();const i=Number(b.dataset.note??b.dataset.area);jumpArea(i);if(b.hasAttribute('data-note'))$('areas').children[i].querySelector('[data-field=note]').focus({preventScroll:true})};
 review.showModal();$('summary').scrollTop=0
}
let busy=false;
$('sendNow').onclick=async()=>{if(busy||savingCameraPhoto)return;busy=true;review.close();document.querySelector('main').inert=true;try{await exportExcel()}finally{busy=false;document.querySelector('main').inert=false}};
const historyDB=new Promise((ok,fail)=>{const r=indexedDB.open('mod-report-history',1);r.onupgradeneeded=()=>{r.result.createObjectStore('meta');r.result.createObjectStore('files')};r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)});
async function hist(fn){
 const db=await historyDB;return new Promise((ok,fail)=>{const t=db.transaction(['meta','files'],'readwrite'),r=fn(t.objectStore('meta'),t.objectStore('files'));t.oncomplete=()=>ok(r?.result);t.onabort=()=>fail(t.error)})
}
$('days').value=localStorage.getItem('modReportDays')==='7'?'7':'30';
async function cleanup(){
 const limit=Date.now()-Number($('days').value)*86400000;
 return hist((m,f)=>{const c=m.openCursor();c.onsuccess=()=>{const x=c.result;if(x){if(x.value.at<limit){f.delete(x.key);x.delete()}x.continue()}}})
}
cleanup().catch(()=>setStatus('Không mở được lịch sử.',true));
async function remember(blob,name){
 const at=Date.now(),record={at,name,date:state.date,reported:state.reported,department:state.department,areas:state.areas.map(a=>({name:a.name,first:a.first,second:a.second,note:a.note,photos:{length:a.photos.length}}))};
 await hist((m,f)=>{m.put(record,at);f.put(blob,at)})
}
async function listReports(){
 const root=$('records');root.textContent='Đang mở…';
 try{await cleanup();const rows=await hist(m=>m.getAll());root.textContent=rows.length?'':'Chưa có báo cáo đã xuất.';
 for(const r of rows.reverse()){
  const b=document.createElement('button');b.className='record';b.textContent=r.date.split('-').reverse().join('/')+' · '+new Date(r.at).toLocaleTimeString('vi-VN')+'  ›\n'+r.reported+' · '+r.department;
  b.onclick=()=>openPast(r).catch(e=>alert(e.message));root.append(b)
 }}catch(e){root.textContent='Không đọc được lịch sử. '+e.message}
}
$('days').onchange=()=>{if($('days').value==='7'&&!confirm('Xóa khỏi lịch sử các báo cáo quá 7 ngày?')){$('days').value='30';return}localStorage.setItem('modReportDays',$('days').value);listReports()};
for(const id of ['versionInfoLink','versionLink']){
 const b=document.createElement('button');b.className='version-link';b.textContent='↶ Lịch sử';b.onclick=()=>{archive.showModal();listReports()};$(id).after(b)
}
async function openPast(r){
 const blob=await hist((m,f)=>f.get(r.at));if(!blob)throw Error('Báo cáo đã hết hạn.');
 const root=$('past');root.innerHTML=summary(r,false);const urls=[];
 const detail=root.querySelector('details');detail.ontoggle=async()=>{if(!detail.open||urls.length)return;
 const zip=await JSZip.loadAsync(blob);
 for(let i=0;i<r.areas.length;i++){const entry=zip.file('xl/media/mod_photo_'+(i+1)+'.jpg');if(!entry)continue;const bytes=await entry.async('uint8array');if(!view.open||!root.contains(detail))return;
 const url=URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}));urls.push(url);$('pastImg'+i).src=url}};
 view.onclose=()=>{urls.forEach(u=>URL.revokeObjectURL(u));root.replaceChildren();$('sendAgain').onclick=$('exportAgain').onclick=null};
 $('exportAgain').onclick=()=>deliver(blob,r.name,false).catch(e=>alert(e.message));
 $('sendAgain').onclick=async()=>{try{if(!await deliver(blob,r.name,true))alert('Chưa chia sẻ. Báo cáo vẫn còn trong Lịch sử.')}catch(e){alert(e.message)}};view.showModal();root.scrollTop=0
}
function downloadReport(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)
}
async function deliver(blob,name,share){
 if(window.MODAndroid?.saveExcel){
  const data=await new Promise((ok,fail)=>{const r=new FileReader();r.onload=()=>ok(r.result.split(',')[1]);r.onerror=()=>fail(Error('Không đọc được file'));r.readAsDataURL(blob)});
  if(!window.MODAndroid.saveExcel(name,data,share))throw Error(share?'Chưa mở được bảng chia sẻ.':'Không lưu được file Excel. Kiểm tra dung lượng máy.');
  return true
 }
 if(!share){downloadReport(blob,name);return true}
 const files=[new File([blob],name,{type:mimeX})];
 if(navigator.share&&(!navigator.canShare||navigator.canShare({files}))){
  try{await navigator.share({files});return true}catch(e){if(e.name==='AbortError'||e.name==='NotAllowedError')return false}
 }
 return false
}
async function completeReport(blob,name){
 try{await remember(blob,name)}catch{throw Error('Không lưu được lịch sử. Hãy kiểm tra dung lượng máy và thử lại.')}
 const message='Đã lưu '+name+' trong Lịch sử. Muốn lưu file riêng, chọn Lịch sử → Tải về máy.';
 showResult(true,message,'Về trang chủ',finishAndGoHome);
 $('resultTitle').textContent='Đã lưu vào lịch sử';
 const retry=$('shareRetry'),home=$('resultAction');
 $('downloadX').hidden=true;
 retry.hidden=false;
 retry.onclick=async()=>{
  if(retry.disabled)return;
  retry.disabled=home.disabled=true;
  try{
   const opened=await deliver(blob,name,true);
   $('resultMessage').textContent=message+(opened?'':'\nChưa chia sẻ. Bấm Chia sẻ để thử lại.');
  }catch(e){$('resultMessage').textContent=message+'\n'+e.message}
  finally{retry.disabled=home.disabled=false}
 };
 await retry.onclick()
}
