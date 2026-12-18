/* 프롬프트 빌더 엔진
   왼쪽에서 고르면 오른쪽 프롬프트에 바로 반영되고, 바뀐 줄이 잠깐 반짝입니다.
   GESB.register(id, cfg)  →  <div class="builder" data-b="id"></div> 자리에 그려짐

   cfg = { hint, levels:{elem:{groups,tpl}, mid:{...}, high:{...}} }  또는  { groups, tpl }
   group = { key, label, max(기본 1; 2 이상이면 여러 개), adv(세부 설정), custom(직접 쓰기),
             text(입력칸: ph 안내문, def 기본값), opts:[ 이름 | [이름, 프롬프트에 들어갈 문장, 기본선택(true)] ] }
   tpl   = 줄바꿈으로 나뉜 템플릿. {키} 자리에 선택한 값이 들어감.
           선택값이 모두 비어 있는 줄은 자동으로 빠짐.
*/
(function(){
  var REG={}, INST=[];
  var EDU={
  me:[['교육연수원 연수 담당','교육연수원에서 교원 연수를 기획·운영하는 담당자',true],['교육지원청 장학사','교육지원청 장학사(교원 지원·학교 컨설팅 담당)'],['교육지원청 주무관','교육지원청 주무관(행정·업무 지원 담당)'],['연수 강사','교육연수원·교육지원청 연수를 맡은 강사']],
  kids:[['연수 대상 교원','연수에 참여하는 초·중·고 교원',true],['신규·저경력 교원','신규·저경력 교원'],['학교 관리자·부장교사','학교 관리자와 부장교사'],['교육청 직원','교육지원청·교육청 직원']],
  mk:[['연수 계획서','연수 계획서',true],['연수 안내 공문·안내문','연수 안내 공문·안내문'],['연수 만족도 설문','연수 만족도 설문'],['강의안·슬라이드','강의안·슬라이드'],['컨설팅 보고서','학교 컨설팅 보고서']],
  aud:[['연수 참여 교원','연수에 참여하는 초·중·고 교원',true],['교육지원청 직원','교육지원청 직원']]
};
var EDU_ME=['me','role'], EDU_KIDS=['kids'], EDU_MK=['mk'], EDU_AUD=['aud','who','readers','r','reader'];
function deriveEdu(base){
  var groups=base.groups.map(function(g){
    var n={}; for(var k in g) n[k]=g[k];
    if(EDU_ME.indexOf(g.key)>=0){ n.opts=EDU.me; }
    else if(EDU_KIDS.indexOf(g.key)>=0){ n.label='연수 대상'; n.opts=EDU.kids; }
    else if(EDU_MK.indexOf(g.key)>=0){ n.label='자주 만드는 자료'; n.opts=EDU.mk; }
    else if(EDU_AUD.indexOf(g.key)>=0 && g.opts && !g.text){
      var add=EDU.aud.map(function(o){ return [o[0],o[1]]; });
      n.opts=add.concat(g.opts.map(function(o){ return typeof o==='string'?o:[o[0],o[1],false]; }));
      n.opts[0]=[add[0][0],add[0][1],true];
    }
    return n;
  });
  return {tpl:base.tpl,groups:groups};
}
window.GESB={register:function(id,cfg){
  if(cfg.levels && !cfg.levels.edu && cfg.levels.elem) cfg.levels.edu=deriveEdu(cfg.levels.elem);
  REG[id]=cfg;
}};

  function curLevel(){ try{ return localStorage.getItem('ges_level')||'elem'; }catch(e){ return 'elem'; } }
  function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
  function norm(o){ return typeof o==='string' ? {l:o,v:o,d:false,t:''} : {l:o[0],v:(o[1]!=null?o[1]:o[0]),d:!!o[2],t:(o[3]||'')}; }

  /* 고른 내용·적은 내용을 이 기기(브라우저)에 자동 저장 — 다른 단계로 옮겼다 돌아와도 남습니다 */
  function skey(id){ return 'gesb_state_v1:'+id; }
  function Builder(root,cfg){
    this.root=root; this.cfg=cfg; this.state={}; this.advOpen=false; this.editing=false; this.dirty=false; this.level=curLevel();
    this.id=root.getAttribute('data-b')||'';
    this.loadState();
    this.draw();
  }
  Builder.prototype.loadState=function(){
    try{
      var raw=localStorage.getItem(skey(this.id)); if(!raw) return;
      var o=JSON.parse(raw);
      if(o && o.st && typeof o.st==='object') this.state=o.st;
    }catch(e){ this.state={}; }
  };
  Builder.prototype.saveState=function(){
    try{ localStorage.setItem(skey(this.id), JSON.stringify({st:this.state,t:Date.now()})); }catch(e){}
  };
  Builder.prototype.conf=function(){ return this.cfg.levels ? (this.cfg.levels[this.level]||this.cfg.levels.elem) : this.cfg; };
  Builder.prototype.initState=function(){
    var self=this, st=this.state;
    this.conf().groups.forEach(function(g){
      var s=st[g.key];
      if(g.calc) return;
      // 저장된 값의 모양이 지금 설정과 맞지 않으면 버리고 기본값으로
      if(s && (g.text ? typeof s.t!=='string' : !Array.isArray(s.sel))){ delete st[g.key]; s=undefined; }
      if(g.text){ if(s==null) st[g.key]={t:g.def||''}; return; }
      var opts=(g.opts||[]).map(norm);
      if(!s){ s=st[g.key]={sel:[],cus:false,ct:''};
        opts.forEach(function(o,i){ if(o.d) s.sel.push(i); });
        if(!s.sel.length && !g.none && !g.multiOnly && (g.max||1)===1 && opts.length) s.sel=[0];
      }
      // 레벨이 바뀌어 선택지가 사라졌으면 기본값으로
      s.sel=s.sel.filter(function(i){ return i<opts.length; });
      if(!s.sel.length && !s.cus && !g.none && (g.max||1)===1 && opts.length) s.sel=[0];
      if(g.link) self.applyLink(g,s);
    });
  };
  /* 앞 단계(예: 2-2)에서 고른 주제를 읽어 이 칸에 자동으로 채움 */
  Builder.prototype.srcState=function(l){
    try{ var o=JSON.parse(localStorage.getItem(skey(l.frm))||'null'); return o && o.st && o.st[l.key] ? o.st[l.key] : null; }catch(e){ return null; }
  };
  Builder.prototype.applyLink=function(g,s){
    var l=g.link, src=this.srcState(l); this.linkInfo={kind:'none'};
    var cfg=REG[l.frm], sg=cfg && cfg.groups.filter(function(x){return x.key===l.key;})[0];
    if(!src || !sg){ return; }
    if(src.cus && (src.ct||'').trim()){ this.linkInfo={kind:'custom',label:src.ct.trim()}; return; }
    var idx=(src.sel&&src.sel.length)?src.sel[0]:0, so=sg.opts.map(norm)[idx]; if(!so) return;
    var label=so.l;
    if(idx>=l.off && idx<l.off+l.n){
      var sig=String(idx);
      if(s._lk!==sig){ s.sel=[idx-l.off]; s.cus=false; s._lk=sig; }
      this.linkInfo={kind:'ok',label:label};
    } else { this.linkInfo={kind:'other',label:label,to:l.to}; }
  };
  Builder.prototype.val=function(g){
    if(g.calc){ var me=this; return g.calc(function(k){ var gg=me.conf().groups.filter(function(x){return x.key===k;})[0]; return gg?me.val(gg):''; }); }
    var s=this.state[g.key]; if(!s) return '';
    if(g.text) return (s.t||'').trim();
    var opts=(g.opts||[]).map(norm), out=[];
    s.sel.slice().sort(function(a,b){return a-b;}).forEach(function(i){ if(opts[i]) out.push(opts[i].v); });
    if(s.cus && (s.ct||'').trim()) out.push(s.ct.trim());
    return out.join(g.join||', ');
  };
  Builder.prototype.draw=function(){
    var self=this, c=this.conf(); this.initState();
    var left='', adv='', num=0;
    c.groups.filter(function(g){return !g.adv;}).concat(c.groups.filter(function(g){return g.adv;})).forEach(function(g){
      if(g.calc) return;
      num++;
      var html='<div class="bg'+(g.mine?' mine':'')+'" data-k="'+g.key+'"><h4><span class="gn">'+num+'</span><span class="gt">'+esc(g.label)+'</span>'+(g.text?'<small>직접 입력</small>':'<small>'+((g.max||1)>1?('여러 개 · 최대 '+g.max+'개'):'하나 고르기')+'</small>')+'</h4>';
      if(g.text){
        html+='<input class="btext" type="text" data-k="'+g.key+'" placeholder="'+esc(g.ph||'')+'" value="'+esc(self.state[g.key].t)+'">';
      }else{
        var s=self.state[g.key]; html+='<div class="chips">';
        (g.opts||[]).map(norm).forEach(function(o,i){
          html+='<button type="button" class="chip'+(s.sel.indexOf(i)>=0?' on':'')+'" data-k="'+g.key+'" data-i="'+i+'">'+esc(o.l)+'</button>';
        });
        if(g.custom) html+='<button type="button" class="chip cus'+(s.cus?' on':'')+'" data-k="'+g.key+'" data-i="c">✏️ 직접 쓰기</button>';
        html+='</div>';
        if(g.filterfor) html+='<div class="fnote" data-for="'+g.filterfor+'"></div>';
        if(g.link) html+=self.linkNote();
        if(g.custom) html+='<input class="btext cinp" type="text" data-k="'+g.key+'" data-c="1" placeholder="'+esc(g.cph||'직접 입력')+'" value="'+esc(s.ct||'')+'" style="'+(s.cus?'':'display:none')+'">';
      }
      html+='</div>';
      if(g.adv) adv+=html; else left+=html;
    });
    var advBtn = adv ? '<button type="button" class="advbtn">'+(this.advOpen?'− 세부 설정 접기':'+ 더 바꾸기 · 세부 설정')+'</button><div class="advbox" style="display:'+(this.advOpen?'block':'none')+'">'+adv+'</div>' : '';
    var who='';
    if(this.cfg.levels){ var LV=[['elem','초등 교사'],['mid','중등 교사'],['high','고등 교사'],['edu','교육연수원·교육지원청']]; who='<div class="whoami"><b>나는</b>'+LV.map(function(x){ return '<button type="button" data-lv="'+x[0]+'" class="'+(self.level===x[0]?'on':'')+'">'+x[1]+'</button>'; }).join('')+'</div>'; }
    this.root.innerHTML=who+'<div class="bsteps"><span><b>1</b> 왼쪽에서 고르기</span><i>→</i><span><b>2</b> 필요하면 직접 고치기</span><i>→</i><span><b>3</b> 복사해서 붙여넣기</span></div>'+
      '<div class="bl"><div class="bltitle">① 선택하기</div>'+left+advBtn+'</div>'+
      '<div class="br"><div class="bhint">'+esc(this.cfg.hint||'💡 왼쪽에서 고르면 오른쪽 프롬프트에 바로 반영돼요.')+'</div>'+
      '<div class="bbar"><div class="bnote">주황색 표시가 내가 고른 부분이에요.<br>누르면 왼쪽 선택 창으로 이동합니다.<br>✓ 고르고 적은 내용은 이 기기에 자동 저장돼요.</div><div class="bbtns"><button type="button" class="breset">↺ 처음으로</button><button type="button" class="bedit">✏️ 직접 고치기</button><button type="button" class="bcopy">📋 복사</button><button type="button" class="bopen">💬 복사 후 Gemini 열기</button></div></div>'+
      '<div class="beditnote">✏️ 오른쪽 프롬프트를 눌러 글자를 직접 고칠 수 있어요. 고친 내용 그대로 복사됩니다. (왼쪽 선택을 바꾸면 선택한 내용으로 다시 만들어집니다)</div>'+
      '<div class="minewarn" id="mw"></div>'+
      '<pre class="bout'+(this.cfg.code?' code':'')+'"></pre></div>';
    this.root.querySelectorAll('.whoami button').forEach(function(b){ b.addEventListener('click',function(){ var lv=b.dataset.lv; try{ localStorage.setItem('ges_level',lv); }catch(x){} if(window.__setLevel) window.__setLevel(lv); else INST.forEach(function(i){ i.level=lv; i.draw(); }); }); });
    this.bind(); this.applyFilter(); this.renderOut(null);
  };
  Builder.prototype.linkNote=function(){
    var i=this.linkInfo||{kind:'none'}, m;
    if(i.kind==='ok') m='<div class="lknote ok">✅ 2-2에서 고른 <b>'+esc(i.label)+'</b>이(가) 자동으로 선택됐어요. 다른 주제로 바꾸고 싶으면 아래에서 다시 고르세요.</div>';
    else if(i.kind==='other') m='<div class="lknote warn">2-2에서 고른 <b>'+esc(i.label)+'</b>은(는) 이 페이지가 아니라 <b>'+i.to+'</b>에서 이어 갑니다. 이 페이지에서 만들려면 아래에서 직접 고르세요.</div>';
    else if(i.kind==='custom') m='<div class="lknote">2-2에서 직접 쓰신 주제 「'+esc(i.label)+'」는 아래에서 가장 가까운 것을 고르면 시트 설계가 채워져요. 맞는 게 없으면 ✏️ 직접 쓰기로 설계를 적어도 됩니다.</div>';
    else m='<div class="lknote">2-2에서 앱 주제를 고르면 여기에 자동으로 채워져요. 아직이라면 아래에서 고르세요.</div>';
    return m;
  };
  /* 학교급·상황을 고르면 어울리는 주제만 보여 줌 */
  Builder.prototype.applyFilter=function(){
    var self=this, root=this.root;
    this.conf().groups.forEach(function(g){
      if(!g.filterby) return;
      var fg=self.conf().groups.filter(function(x){return x.key===g.filterby;})[0], fs=self.state[g.filterby];
      var tag=(fg && fs && fs.sel.length) ? fg.opts.map(norm)[fs.sel[0]].v : 'all';
      var s=self.state[g.key], n=0, tot=0;
      g.opts.map(norm).forEach(function(o,i){
        var chip=root.querySelector('.chip[data-k="'+g.key+'"][data-i="'+i+'"]'); if(!chip) return;
        var show=(tag==='all') || (o.t||'').split(' ').indexOf(tag)>=0 || s.sel.indexOf(i)>=0;
        chip.style.display=show?'':'none'; tot++; if(show) n++;
      });
      var note=root.querySelector('.fnote[data-for="'+g.key+'"]');
      if(note) note.textContent = tag==='all' ? '' : '이 상황에 어울리는 주제 '+n+'가지만 추렸어요. 전체를 보려면 위에서 “전체 보기”를 고르세요.';
    });
  };
  Builder.prototype.lines=function(){
    var self=this, c=this.conf(), gm={};
    c.groups.forEach(function(g){ gm[g.key]=g; });
    var out=[];
    c.tpl.split('\n').forEach(function(line){
      var keys=[], toks=(line.match(/\{[a-zA-Z0-9_]+\}/g)||[]).filter(function(t){ return gm[t.slice(1,-1)]; });
      var vals={}, allEmptyOpt=toks.length>0;
      toks.forEach(function(t){
        var k=t.slice(1,-1), g=gm[k]; if(!g){ vals[k]=''; return; }
        var v=self.val(g); vals[k]=v; keys.push(k);
        if(g.text || g.calc || v) allEmptyOpt=false;
      });
      if(toks.length && allEmptyOpt) return;
      var html='', plain='', last=0, re=/\{([a-zA-Z0-9_]+)\}/g, m;
      var lbm=!self.cfg.code && line.match(/^(\[[^\]{}]+\])/);
      if(lbm){ html='<span class="lb">'+esc(lbm[1])+'</span>'; plain=lbm[1]; last=lbm[1].length; re.lastIndex=last; }
      while((m=re.exec(line))){
        var pre=line.slice(last,m.index); html+=esc(pre); plain+=pre;
        var k=m[1], g=gm[k], v=vals[k];
        if(!g){ html+=esc(m[0]); plain+=m[0]; last=m.index+m[0].length; continue; }
        if(g && g.text && !v){ var phv=self.cfg.code ? (g.ph||k) : '['+(g.ph||k)+']'; html+='<span class="tok ph'+(g.mine?' mine':'')+'" data-k="'+k+'">'+esc(phv)+'</span>'; plain+=phv; }
        else{ html+='<span class="tok" data-k="'+k+'">'+esc(v)+'</span>'; plain+=v; }
        last=m.index+m[0].length;
      }
      html+=esc(line.slice(last)); plain+=line.slice(last);
      out.push({html:html,plain:plain,keys:keys});
    });
    return out;
  };
  Builder.prototype.renderOut=function(changed){
    var L=this.lines(), pre=this.root.querySelector('.bout'), plain=[];
    pre.innerHTML=L.map(function(l){
      plain.push(l.plain);
      var fl=changed && l.keys.indexOf(changed)>=0 ? ' flash' : '';
      return '<div class="ln'+fl+'">'+(l.html||'&nbsp;')+'</div>';
    }).join('');
    this.plain=plain.join('\n').replace(/\n{3,}/g,'\n\n');
    this.dirty=false; if(this.editing) pre.setAttribute('contenteditable','true');
    if(changed) this.saveState();   // 사용자가 고르거나 적었을 때만 저장
  };
  Builder.prototype.bind=function(){
    var self=this, root=this.root;
    root.querySelectorAll('.chip').forEach(function(b){
      b.addEventListener('click',function(){
        var k=b.dataset.k, g=self.conf().groups.filter(function(x){return x.key===k;})[0], s=self.state[k], i=b.dataset.i, max=g.max||1;
        if(i==='c'){
          if(s.cus){ s.cus=false; }
          else{ if(max===1){ s.sel=[]; } else if(s.sel.length+(s.cus?1:0)>=max){ s.sel.shift(); } s.cus=true; }
        }else{
          i=parseInt(i,10); var pos=s.sel.indexOf(i);
          if(max===1){
            if(pos>=0){ if(g.none||g.multiOnly){ s.sel=[]; } } else { s.sel=[i]; s.cus=false; }
          }else{
            if(pos>=0) s.sel.splice(pos,1);
            else{ if(s.sel.length+(s.cus?1:0)>=max) s.sel.shift(); s.sel.push(i); }
          }
        }
        // chip 상태 갱신
        root.querySelectorAll('.chip[data-k="'+k+'"]').forEach(function(x){
          var xi=x.dataset.i; x.classList.toggle('on', xi==='c' ? !!s.cus : s.sel.indexOf(parseInt(xi,10))>=0);
        });
        var ci=root.querySelector('.cinp[data-k="'+k+'"]'); if(ci){ ci.style.display=s.cus?'':'none'; if(s.cus) ci.focus(); }
        self.renderOut(k);
        self.applyFilter();
      });
    });
    root.querySelectorAll('.btext').forEach(function(inp){
      inp.addEventListener('input',function(){
        var k=inp.dataset.k, s=self.state[k];
        if(inp.dataset.c){ s.ct=inp.value; } else { s.t=inp.value; }
        self.renderOut(k);
      });
    });
    var outEl=root.querySelector('.bout'), eb=root.querySelector('.bedit');
    function setEdit(on){
      self.editing=on; root.classList.toggle('editing',on);
      if(on){ outEl.setAttribute('contenteditable','true'); outEl.focus(); eb.textContent='✅ 고치기 끝'; }
      else{ outEl.removeAttribute('contenteditable'); eb.textContent='✏️ 직접 고치기'; }
    }
    eb.addEventListener('click',function(){ setEdit(!self.editing); });
    // 처음으로: 두 번 눌러야 지워짐(실수 방지)
    var rb=root.querySelector('.breset'), rbTimer=null;
    if(rb) rb.addEventListener('click',function(){
      if(rb.dataset.arm!=='1'){
        rb.dataset.arm='1'; rb.textContent='정말 지울까요? 한 번 더';
        rbTimer=setTimeout(function(){ rb.dataset.arm=''; rb.textContent='↺ 처음으로'; },3000);
        return;
      }
      clearTimeout(rbTimer);
      try{ localStorage.removeItem(skey(self.id)); }catch(e){}
      self.state={}; self.editing=false; root.classList.remove('editing'); self.draw();
    });
    outEl.addEventListener('input',function(){ self.dirty=true; });
    outEl.addEventListener('click',function(ev){
      if(self.editing) return;
      var t=ev.target.closest('.tok'); if(!t) return;
      var grp=root.querySelector('.bg[data-k="'+t.dataset.k+'"]'); if(!grp) return;
      var box=root.querySelector('.advbox'), btn=root.querySelector('.advbtn');
      if(box && box.contains(grp) && box.style.display==='none'){ self.advOpen=true; box.style.display='block'; if(btn) btn.textContent='− 세부 설정 접기'; }
      grp.scrollIntoView({block:'center',behavior:'smooth'});
      grp.classList.remove('pulse'); void grp.offsetWidth; grp.classList.add('pulse');
    });
    var ab=root.querySelector('.advbtn');
    if(ab) ab.addEventListener('click',function(){
      self.advOpen=!self.advOpen;
      root.querySelector('.advbox').style.display=self.advOpen?'block':'none';
      ab.textContent=self.advOpen?'− 세부 설정 접기':'+ 더 바꾸기 · 세부 설정';
    });
    root.querySelector('.bcopy').addEventListener('click',function(){
      var btn=this, t=self.dirty ? self.root.querySelector('.bout').innerText.replace(/\u00a0/g,' ') : self.plain;
      var mw=self.root.querySelector('.minewarn');
      var miss=self.conf().groups.filter(function(g){ return g.mine && !self.val(g); });
      if(mw){
        if(miss.length){
          mw.textContent='이 프롬프트에는 아직 선생님의 씨앗이 없습니다. 아래 \u2018'+(miss[0].label||'씨앗')+'\u2019에 한 줄만 적어 보세요 — 그 한 줄이 이것을 선생님의 수업으로 만듭니다.';
          mw.classList.add('on');
          var grp=self.root.querySelector('.bg.mine');
          if(grp){ grp.classList.remove('pulse'); void grp.offsetWidth; grp.classList.add('pulse'); }
        } else { mw.classList.remove('on'); mw.textContent=''; }
      }
      function ok(){ btn.textContent='✅ 복사됨'; setTimeout(function(){ btn.textContent='📋 복사'; },1500); }
      function fb(){ var ta=document.createElement('textarea'); ta.value=t; document.body.appendChild(ta); ta.select();
        try{ document.execCommand('copy'); ok(); }catch(e){ btn.textContent='⚠️ 실패'; } document.body.removeChild(ta); }
      if(navigator.clipboard&&navigator.clipboard.writeText){ navigator.clipboard.writeText(t).then(ok).catch(fb); } else fb();
    });
    root.querySelector('.bopen').addEventListener('click',function(){
      var btn=this, t=self.dirty ? self.root.querySelector('.bout').innerText.replace(/ /g,' ') : self.plain;
      // 팝업 차단을 피하려 창을 먼저 연 뒤 복사
      var win=window.open('https://gemini.google.com/app','_blank','noopener');
      function done(){ btn.textContent='✅ 복사됨 · 붙여넣기(Ctrl+V)'; setTimeout(function(){ btn.textContent='💬 복사 후 Gemini 열기'; },2600); }
      function fb(){ var ta=document.createElement('textarea'); ta.value=t; document.body.appendChild(ta); ta.select(); try{ document.execCommand('copy'); }catch(e){} document.body.removeChild(ta); done(); }
      if(navigator.clipboard&&navigator.clipboard.writeText){ navigator.clipboard.writeText(t).then(done).catch(fb); } else fb();
      if(!win){ btn.textContent='⚠️ 팝업을 허용해 주세요'; setTimeout(function(){ btn.textContent='💬 복사 후 Gemini 열기'; },2600); }
    });
  };

  function boot(){
    if(document.querySelector('.builder[data-b]')) document.body.classList.add('hasb');
    document.querySelectorAll('.builder[data-b]').forEach(function(el){
      var cfg=REG[el.getAttribute('data-b')]; if(!cfg) return;
      if(cfg.levels) document.body.classList.add('lv-aware');
      INST.push(new Builder(el,cfg));
    });
    try{ var lv=localStorage.getItem('ges_level')||'elem';
      (window.__lvCbs||[]).forEach(function(f){ try{ f(lv); }catch(e){} });
    }catch(e){}
  }
  (window.__lvCbs=window.__lvCbs||[]).push(function(lv){
    INST.forEach(function(b){ if(b.level!==lv){ b.level=lv; b.draw(); } });
  });
  window.GESB_boot=boot;
  document.addEventListener('DOMContentLoaded',function(){ setTimeout(boot,0); });
})();
