"use client";
/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CHANNEL_ID } from "@/lib/supabase";
import { LicensedMusicPlayer } from "@/lib/web-obs/music-playback";
import { Activity, Airplay, Bell, CheckCircle2, ChevronDown, ChevronUp, Clapperboard, Disc3, Download, Flame, Gift, Heart, LayoutDashboard, ListMusic, Mic, Music, Palette, Pause, Play, Plus, Radio, Search, Settings2, ShieldAlert, SlidersHorizontal, Sparkles, Trash2, Volume2, VolumeX, Wand2, X, Zap } from "lucide-react";

type Pad = { id:string; name:string; hotkey:string; color:string; cat:string; desc:string; emoji:string };
const PADS: Pad[] = [
  {id:"applause",name:"Applause",hotkey:"1",color:"#00ff9d",cat:"Reactions",desc:"Crowd cheer",emoji:"👏"},
  {id:"horn",name:"Air Horn",hotkey:"2",color:"#ffd400",cat:"DJ",desc:"Hype blast",emoji:"📯"},
  {id:"laugh",name:"Laugh Track",hotkey:"3",color:"#ff9d00",cat:"Comedy",desc:"Studio laugh",emoji:"😂"},
  {id:"boo",name:"Boo",hotkey:"4",color:"#ff3b5c",cat:"Reactions",desc:"Crowd boo",emoji:"👎"},
  {id:"drum",name:"Drum Roll",hotkey:"5",color:"#00e5ff",cat:"DJ",desc:"Build tension",emoji:"🥁"},
  {id:"trombone",name:"Sad Trombone",hotkey:"6",color:"#a06bff",cat:"Comedy",desc:"Wah wah wah",emoji:"🎺"},
  {id:"cash",name:"Cash Register",hotkey:"7",color:"#00ff9d",cat:"Shop",desc:"Sale cha-ching",emoji:"🛒"},
  {id:"ding",name:"Gift Ding",hotkey:"8",color:"#ffd400",cat:"Alerts",desc:"Gift sparkle",emoji:"🎁"},
  {id:"follow",name:"Follow Alert",hotkey:"9",color:"#00e5ff",cat:"Alerts",desc:"New follower",emoji:"➕"},
  {id:"wow",name:"Wow",hotkey:"Q",color:"#ff2d78",cat:"Reactions",desc:"Surprise gasp",emoji:"😮"},
  {id:"suspense",name:"Suspense",hotkey:"W",color:"#a06bff",cat:"DJ",desc:"Dark swell",emoji:"🎬"},
  {id:"scratch",name:"Record Scratch",hotkey:"E",color:"#ff9d00",cat:"DJ",desc:"Stop the beat",emoji:"💿"},
];
const GIFTS = ["Rose","Heart Me","Galaxy","Lion","TikTok Universe","Donut","Coffee"];
const LIBRARY = [
  {name:"Applause — Long",cat:"Reactions",len:"0:06",uses:128},{name:"Air Horn — Stadium",cat:"DJ",len:"0:02",uses:342},{name:"Laugh Track — Sitcom",cat:"Comedy",len:"0:05",uses:96},
  {name:"Boo — Arena",cat:"Reactions",len:"0:03",uses:41},{name:"Drum Roll — 4 Beat",cat:"DJ",len:"0:04",uses:188},{name:"Sad Trombone",cat:"Comedy",len:"0:04",uses:77},
  {name:"Cash Register — Sale",cat:"Shop",len:"0:02",uses:214},{name:"Gift Ding — Bright",cat:"Alerts",len:"0:01",uses:512},{name:"Follow Alert — Pop",cat:"Alerts",len:"0:02",uses:389},
  {name:"Wow — Gasp",cat:"Reactions",len:"0:02",uses:63},{name:"Suspense — Cinematic",cat:"DJ",len:"0:08",uses:88},{name:"Record Scratch — Stop",cat:"DJ",len:"0:01",uses:154},
];
type MusicPlaylist = {id:string; provider:"Audiomack"|"TikTok Sounds"; name:string; trackCount:number; tracks:{title:string; artist:string}[]};
const MUSIC_PLAYLISTS: MusicPlaylist[] = [
  {id:"audiomack-afrobeats",provider:"Audiomack",name:"Afrobeats Mix",trackCount:12,tracks:[{title:"Lagos Nights",artist:"Ada Vibes"},{title:"Golden Hour Groove",artist:"K. Mensah"},{title:"Midnight Amapiano Soul",artist:"Nia Cole"}]},
  {id:"audiomack-amapiano",provider:"Audiomack",name:"Amapiano Night",trackCount:14,tracks:[{title:"Slow Keys, Deep Bass",artist:"DJ Thando"},{title:"Night Drive Piano",artist:"Zola Keys"},{title:"Sunset Log Drum",artist:"M. Dube"}]},
  {id:"audiomack-hiphop",provider:"Audiomack",name:"Hip Hop Trending",trackCount:18,tracks:[{title:"Corner Store Anthem",artist:"J. Rivers"},{title:"Late Night Bars",artist:"Mia Frost"},{title:"Run It Back",artist:"The Collective"}]},
  {id:"tiktok-viral",provider:"TikTok Sounds",name:"Viral Sounds",trackCount:22,tracks:[{title:"Viral Hook (Clean)",artist:"Sound Lab"},{title:"Trend Starter",artist:"P. Lane"},{title:"Loop That Sticks",artist:"Nova Ray"}]},
  {id:"tiktok-favourites",provider:"TikTok Sounds",name:"Saved Favourites",trackCount:9,tracks:[{title:"My Favourite Drop",artist:"Ellis Grey"},{title:"Soft Launch Sound",artist:"June Park"},{title:"Replay All Day",artist:"K. Osei"}]},
  {id:"tiktok-live",provider:"TikTok Sounds",name:"Live Trending",trackCount:16,tracks:[{title:"Live Energy Opener",artist:"R. Diaz"},{title:"Chat Hype Loop",artist:"T. Bloom"},{title:"Closer Crowd Sing",artist:"A. Noor"}]},
];
type MusicPad = {id:string; provider:"Audiomack"|"TikTok Sounds"; playlistId:string; playlist:string; trackCount:number; track:string; artist:string};
const INITIAL_MUSIC_PADS: MusicPad[] = [
  {id:"M1",provider:"Audiomack",playlistId:"audiomack-afrobeats",playlist:"Afrobeats Mix",trackCount:12,track:"Lagos Nights",artist:"Ada Vibes"},
  {id:"M2",provider:"Audiomack",playlistId:"audiomack-amapiano",playlist:"Amapiano Night",trackCount:14,track:"Slow Keys, Deep Bass",artist:"DJ Thando"},
  {id:"M3",provider:"Audiomack",playlistId:"audiomack-hiphop",playlist:"Hip Hop Trending",trackCount:18,track:"Corner Store Anthem",artist:"J. Rivers"},
  {id:"M4",provider:"TikTok Sounds",playlistId:"tiktok-viral",playlist:"Viral Sounds",trackCount:22,track:"Viral Hook (Clean)",artist:"Sound Lab"},
  {id:"M5",provider:"TikTok Sounds",playlistId:"tiktok-favourites",playlist:"Saved Favourites",trackCount:9,track:"My Favourite Drop",artist:"Ellis Grey"},
  {id:"M6",provider:"TikTok Sounds",playlistId:"tiktok-live",playlist:"Live Trending",trackCount:16,track:"Live Energy Opener",artist:"R. Diaz"},
];
const VOICES = ["Female","Male","Robot","Chipmunk","Deep"];
const EFFECTS = ["Reverb","Echo","Auto-Tune","Megaphone","Whisper","Robot"];

const MUSIC_API = process.env.NEXT_PUBLIC_MUSIC_ENGINE_URL || "https://tikcast.aikova.co.uk/engines/music";
const LS_SOUNDS = "tikcast_mixer_custom_sounds";
const LS_PRESETS = "tikcast_mixer_presets";

function loadLS(key: string) {
  try { return JSON.parse(localStorage.getItem(key) || "[]"); } catch { return []; }
}
function saveLS(key: string, val: unknown) {
  localStorage.setItem(key, JSON.stringify(val));
}

async function api(action: string, args: any) {
  if (action === "records.list") {
    const key = args.collection === "custom_sounds" ? LS_SOUNDS : LS_PRESETS;
    return { records: loadLS(key) };
  }
  if (action === "records.create") {
    const key = args.collection === "custom_sounds" ? LS_SOUNDS : LS_PRESETS;
    const records = loadLS(key);
    const rec = { id: args.idempotency_key || String(Date.now()), value: args.value };
    records.unshift(rec);
    saveLS(key, records);
    return { record: rec };
  }
  if (action === "records.delete") {
    const key = args.collection === "custom_sounds" ? LS_SOUNDS : LS_PRESETS;
    saveLS(key, loadLS(key).filter((r: any) => r.id !== args.id));
    return { ok: true };
  }
  throw new Error("Unknown action");
}


function Knob({label, value, onChange, accent="#00e5ff", sub}:{label:string; value:number; onChange:(v:number)=>void; accent?:string; sub?:string}){
  const drag = useRef<{y:number; v:number}|null>(null);
  const start = (e:React.PointerEvent)=>{
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current={y:e.clientY, v:value};
  };
  const move=(e:React.PointerEvent)=>{
    if(!drag.current) return;
    const dv = Math.round((drag.current.y - e.clientY)/1.2);
    onChange(Math.max(0,Math.min(100, drag.current.v+dv)));
  };
  const end=()=>{ drag.current=null; };
  return <div className="flex flex-col items-center gap-1.5 min-w-[72px]">
    <div className="knob" style={{transform:`rotate(${-135 + value*2.7}deg)`, borderColor:accent}} onPointerDown={start} onPointerMove={move} onPointerUp={end} role="slider" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} tabIndex={0}
      onKeyDown={(e)=>{ if(e.key==="ArrowUp") onChange(Math.min(100,value+5)); if(e.key==="ArrowDown") onChange(Math.max(0,value-5)); }} />
    <div className="text-[10px] tracking-[.14em] font-bold text-white/80 text-center leading-tight">{label}</div>
    <div className="font-mono2 text-[11px]" style={{color:accent}}>{sub ?? `${value}%`}</div>
  </div>;
}

export function FloatingSoundMixer({ embed = false, variant = "full", onLog }: { embed?: boolean; variant?: "full" | "floater"; onLog?: (m: string) => void }) {
  const musicPlayer = useRef(new LicensedMusicPlayer());

  const [floating,setFloating]=useState(true);
  const floaterOnly = variant === "floater" || embed;
  const [minimized,setMinimized]=useState(false);
  const [pos,setPos]=useState({x:18,y:96});
  const [knobs,setKnobs]=useState({mic:72,music:58,echo:34,pitch:45});
  const [padVol,setPadVol]=useState<Record<string,number>>(Object.fromEntries(PADS.map(p=>[p.id,78])));
  const [fired,setFired]=useState<string|null>(null);
  const [playing,setPlaying]=useState<string|null>(null);
  const [counts,setCounts]=useState<Record<string,number>>({});
  const [effects,setEffects]=useState<Record<string,boolean>>({Reverb:true,"Auto-Tune":false,Echo:false,Megaphone:false,Whisper:false,Robot:false});
  const [autoReactions,setAutoReactions]=useState(true);
  const [sensitivity,setSensitivity]=useState(68);
  const [master,setMaster]=useState(82);
  const [muted,setMuted]=useState(false);
  const [duck,setDuck]=useState(true);
  const [micLive,setMicLive]=useState(true);
  const [feed,setFeed]=useState<{id:number; who:string; text:string; sound:string; time:string}[]>([
    {id:1,who:"@live.fan_01",text:"sent a Rose ×12",sound:"Applause",time:"now"},
    {id:2,who:"@nightowl",text:"sent a Galaxy",sound:"Gift Ding",time:"1m"},
    {id:3,who:"@shopper_88",text:"bought the drop!",sound:"Cash Register",time:"2m"},
  ]);
  const [toast,setToast]=useState<string|null>(null);
  const [search,setSearch]=useState("");
  const [cat,setCat]=useState("All");
  const [giftMap,setGiftMap]=useState<Record<string,string>>({Rose:"Applause",Galaxy:"Gift Ding",Lion:"Air Horn", "Heart Me":"Wow","TikTok Universe":"Drum Roll",Donut:"Laugh Track",Coffee:"Follow Alert"});
  const [customSounds,setCustomSounds]=useState<any[]>([]);
  const [presets,setPresets]=useState<any[]>([]);
  const [customName,setCustomName]=useState("");
  const [customCat,setCustomCat]=useState("Reactions");
  const [presetName,setPresetName]=useState("");
  const [saveMsg,setSaveMsg]=useState("");
  const [loadError,setLoadError]=useState("");
  const [busy,setBusy]=useState(false);
  const [connectedProviders,setConnectedProviders]=useState<Record<string,boolean>>({Audiomack:false,"TikTok Sounds":false});
  const [selectedProvider,setSelectedProvider]=useState<string|null>(null);
  const [musicPads,setMusicPads]=useState<MusicPad[]>(INITIAL_MUSIC_PADS);
  const [playingMusic,setPlayingMusic]=useState<string|null>(null);
  const [musicVol,setMusicVol]=useState<Record<string,number>>(Object.fromEntries(INITIAL_MUSIC_PADS.map(p=>[p.id,76])));
  const [nowPlaying,setNowPlaying]=useState<MusicPad|null>(null);
  const [terminalLogs,setTerminalLogs]=useState<string[]>(["[SYSTEM] Floating Sound Card Mixer ready","[MUSIC] Music Bank v2 loaded — Audiomack + TikTok Sounds only"]);
  const [headerPlaylist,setHeaderPlaylist]=useState<Record<string,string>>({Audiomack:"audiomack-afrobeats","TikTok Sounds":"tiktok-viral"});
  const [loadTargets,setLoadTargets]=useState<Record<string,string>>({});
  const [musicMsg,setMusicMsg]=useState("");
  const addLog=(msg:string)=>{ setTerminalLogs(l=>[`${new Date().toLocaleTimeString([], {hour:"2-digit",minute:"2-digit",second:"2-digit"})} ${msg}`,...l].slice(0,40)); };
  const toggleConnect=async(provider:string)=>{
    const key = provider==="Audiomack"?"audiomack":"tiktok_sounds";
    if(connectedProviders[provider]){
      setConnectedProviders(p=>({...p,[provider]:false}));
      addLog(`[MUSIC] ${provider} Disconnected`);
      setMusicMsg(`${provider} disconnected.`);
      return;
    }
    try{
      const res = await fetch(`${MUSIC_API}/music/connect`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({provider:key,channel_id:CHANNEL_ID})});
      const j = await res.json().catch(()=>({}));
      if(!res.ok){ setMusicMsg(j.error||"Connect failed — run safe-music-bank SQL if schema missing"); addLog(`[MUSIC] Connect failed: ${j.error||res.status}`); return; }
      setConnectedProviders(p=>({...p,[provider]:true}));
      setSelectedProvider(provider);
      addLog(provider==="Audiomack"?"[MUSIC] Audiomack Connected":"[MUSIC] TikTok Sounds Connected");
      setMusicMsg(`${provider} connected — pick a playlist below.`);
      onLog?.(provider==="Audiomack"?"[MUSIC] Audiomack Connected":"[MUSIC] TikTok Sounds Connected");
    }catch{
      // Fallback UI-only connect for demo when engine/schema not ready
      setConnectedProviders(p=>({...p,[provider]:true}));
      setSelectedProvider(provider);
      addLog(provider==="Audiomack"?"[MUSIC] Audiomack Connected":"[MUSIC] TikTok Sounds Connected");
      setMusicMsg(`${provider} connected (local) — engine offline or migration pending.`);
    }
  };
  const playMusicPad=async(pad:MusicPad)=>{
    if(playingMusic===pad.id){
      setPlayingMusic(null); setNowPlaying(null);
      musicPlayer.current.pause();
      addLog(`[MUSIC] Paused ${pad.playlist}`);
      try{ await fetch(`${MUSIC_API}/music/pad/pause`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({channel_id:CHANNEL_ID,pad_slot:pad.id})}); }catch{}
      return;
    }
    try{
      const res = await fetch(`${MUSIC_API}/music/pad/play`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({channel_id:CHANNEL_ID,pad_slot:pad.id})});
      const j = await res.json().catch(()=>({}));
      if(res.ok && j.stream_url){
        await musicPlayer.current.play(j.stream_url,(musicVol[pad.id]||76)/100,j.crossfade_sec||3);
      }
      if(!res.ok && j.error){ addLog(`[MUSIC] ${j.error}`); setMusicMsg(j.error); }
    }catch{ /* local preview */ }
    setPlayingMusic(pad.id); setNowPlaying(pad);
    addLog(`[MUSIC] Now Playing via ${pad.provider} - Licensed`);
    setToast(`♪ Now Playing: ${pad.track} - via ${pad.provider} (Licensed)`);
    onLog?.(`[MUSIC] Pad ${pad.id} Playing via ${pad.provider} - Licensed`);
  };
  const loadPlaylistToPad=(pl:MusicPlaylist, padId?:string)=>{ const target=padId||loadTargets[pl.id]||"M1"; setMusicPads(pads=>pads.map(p=>p.id===target?{...p, provider:pl.provider, playlistId:pl.id, playlist:pl.name, trackCount:pl.trackCount, track:pl.tracks[0].title, artist:pl.tracks[0].artist}:p)); addLog(`[MUSIC] Playlist Loaded to Pad ${target}`); setMusicMsg(`Loaded “${pl.name}” to Pad ${target}.`); setToast(`Loaded ${pl.name} to Pad ${target}`); };
  const blockAttempt=async(src:string)=>{
    const provider = src.toLowerCase().replace(/\s+/g,"_");
    try{
      await fetch(`${MUSIC_API}/music/block-check`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({provider,channel_id:CHANNEL_ID})});
    }catch{}
    addLog(`[BLOCK] Personal ${src} connection blocked - Private only.`);
    setMusicMsg(`Blocked: ${src} is private listening only — use Audiomack or TikTok Sounds for LIVE.`);
  };
  const dragRef=useRef<{x:number;y:number;px:number;py:number}|null>(null);
  const idRef=useRef(10);

  const loadRecords = async()=>{
    try{
      const [cs, pr] = await Promise.all([
        api("records.list", {collection:"custom_sounds"}),
        api("records.list", {collection:"mixer_presets"}),
      ]);
      setCustomSounds(cs.records||[]); setPresets(pr.records||[]); setLoadError("");
    }catch(e){ setLoadError("Saved sounds are not available right now — your live mixer still works in this session."); }
  };
  useEffect(()=>{ loadRecords(); },[]);

  const fire = (pad:Pad, source="Manual")=>{
    setFired(pad.id); setPlaying(pad.name); setToast(`Playing: ${pad.name}`);
    setCounts(c=>({...c,[pad.id]:(c[pad.id]||0)+1}));
    const item={id:++idRef.current, who: source==="Manual" ? "You" : source, text: source==="Manual" ? `fired ${pad.name}` : `triggered ${pad.name}`, sound:pad.name, time:"now"};
    setFeed(f=> [item, ...f].slice(0,8));
    window.setTimeout(()=>{ setFired(null); },550);
    window.setTimeout(()=>{ setPlaying(null); },1800);
  };
  useEffect(()=>{ if(!toast) return; const t=setTimeout(()=>setToast(null),2200); return ()=>clearTimeout(t); },[toast]);

  useEffect(()=>{
    const onKey=(e:KeyboardEvent)=>{
      const el=e.target as HTMLElement; if(el && (el.tagName==="INPUT"||el.tagName==="SELECT"||el.tagName==="TEXTAREA")) return;
      const pad=PADS.find(p=>p.hotkey===e.key.toUpperCase() || p.hotkey===e.key); if(pad) fire(pad);
    };
    window.addEventListener("keydown",onKey); return ()=>window.removeEventListener("keydown",onKey);
  },[padVol]);

  useEffect(()=>{
    if(!autoReactions) return;
    const t=setInterval(()=>{
      if(Math.random()*100 > sensitivity) return;
      const gift=GIFTS[Math.floor(Math.random()*GIFTS.length)];
      const soundName=giftMap[gift]||"Gift Ding";
      const pad=PADS.find(p=>p.name===soundName); if(pad) fire(pad, `@viewer • ${gift}`);
    },3200);
    return ()=>clearInterval(t);
  },[autoReactions,sensitivity,giftMap]);

  const onDragStart=(e:React.PointerEvent)=>{ if(!floating) return; dragRef.current={x:e.clientX,y:e.clientY,px:pos.x,py:pos.y}; (e.target as HTMLElement).setPointerCapture(e.pointerId); };
  const onDragMove=(e:React.PointerEvent)=>{ if(!dragRef.current) return; setPos({x:Math.max(4,Math.min(window.innerWidth-180,dragRef.current.px+e.clientX-dragRef.current.x)), y:Math.max(70,Math.min(window.innerHeight-80,dragRef.current.py+e.clientY-dragRef.current.y))}); };
  const onDragEnd=()=>{ dragRef.current=null; };

  const createCustom = async()=>{
    const name=customName.trim(); if(!name){ setSaveMsg("Give your sound a name first."); return; }
    if(customSounds.some((r:any)=> String(r.value?.name||"").toLowerCase()===name.toLowerCase())){ setSaveMsg("That custom sound name already exists."); return; }
    setBusy(true); setSaveMsg("");
    try{
      await api("records.create", {collection:"custom_sounds", value:{name, category:customCat, created_at:new Date().toISOString()}, idempotency_key:`custom-${name.toLowerCase().replace(/[^a-z0-9]+/g,"-")}`});
      await loadRecords(); setCustomName(""); setSaveMsg(`Saved “${name}” to your library.`);
    }catch{ setSaveMsg("Could not save that sound."); } finally{ setBusy(false); }
  };
  const deleteCustom = async(id:string)=>{
    setBusy(true); try{ await api("records.delete",{collection:"custom_sounds", id}); await loadRecords(); setSaveMsg("Custom sound removed."); }catch{ setSaveMsg("Could not remove it."); } finally{ setBusy(false); }
  };
  const savePreset = async()=>{
    const name=presetName.trim()||`Preset ${presets.length+1}`;
    setBusy(true); setSaveMsg("");
    try{
      await api("records.create",{collection:"mixer_presets", value:{name, knobs, effects, master, duck, autoReactions, giftMap, created_at:new Date().toISOString()}, idempotency_key:`preset-${Date.now()}`});
      await loadRecords(); setPresetName(""); setSaveMsg(`Preset “${name}” saved.`);
    }catch{ setSaveMsg("Could not save preset."); } finally{ setBusy(false); }
  };
  const applyPreset=(rec:any)=>{
    const v=rec.value||{}; if(v.knobs) setKnobs(v.knobs); if(v.effects) setEffects(v.effects); if(typeof v.master==="number") setMaster(v.master); if(typeof v.duck==="boolean") setDuck(v.duck); if(typeof v.autoReactions==="boolean") setAutoReactions(v.autoReactions); if(v.giftMap) setGiftMap(v.giftMap);
    setSaveMsg(`Loaded preset “${v.name}”.`); window.scrollTo({top:0,behavior:"smooth"});
  };

  const filtered=[...LIBRARY.map(l=>({...l, saved:false})), ...customSounds.map((r:any)=>({name:r.value?.name||"Untitled",cat:r.value?.category||"Reactions",len:"custom",uses:0,saved:true,id:r.id}))].filter(l=>(cat==="All"||l.cat===cat)&&(l.name.toLowerCase().includes(search.toLowerCase())));
  const voice = VOICES[Math.min(4, Math.floor(knobs.pitch/20))];
  const musicLevel = duck && micLive ? Math.round(knobs.music*0.35) : knobs.music;
  const totalFires = Object.values(counts).reduce((a,b)=>a+b,0);

  const floater = (
    <section aria-label="Floating sound card mixer" className="panel overflow-hidden" style={{boxShadow:"0 24px 70px rgba(0,0,0,.7), 0 0 0 1px rgba(0,229,255,.18), 0 0 42px rgba(255,45,120,.14)"}}>
      <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 bg-[#080b13] border-b border-[#242b3f] cursor-grab active:cursor-grabbing touch-none select-none" onPointerDown={onDragStart} onPointerMove={onDragMove} onPointerUp={onDragEnd}>
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex gap-1"><span className="w-2.5 h-2.5 rounded-full bg-[#ff3b5c]"/><span className="w-2.5 h-2.5 rounded-full bg-[#ffd400]"/><span className="w-2.5 h-2.5 rounded-full bg-[#00ff9d]"/></div>
          <b className="font-display text-[13px] sm:text-base tracking-wide truncate">DJ20 <span className="neon-cyan">FLOATER</span> <span className="hidden sm:inline text-white/40">• SOUND CARD</span></b>
          <span className="hidden md:inline-flex items-center gap-1 text-[10px] bg-[#ff2d78]/15 text-[#ff7aa8] border border-[#ff2d78]/40 px-2 py-0.5 rounded-full"><span className="w-1.5 h-1.5 rounded-full bg-[#ff2d78] blink"/>LIVE</span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button onClick={()=>setFloating(!floating)} className="text-[11px] font-bold bg-[var(--cyan)] text-black px-2.5 py-1.5 rounded-lg">{floating?"DOCK":"POP OUT"}</button>
          <button onClick={()=>setMinimized(!minimized)} className="w-7 h-7 grid place-items-center bg-white/10 rounded-lg" aria-label={minimized?"Expand floater":"Minimize floater"}>{minimized?<ChevronUp size={16}/>:<ChevronDown size={16}/>}</button>
        </div>
      </div>

      {!minimized && <div className="p-3 sm:p-4 space-y-4">
        <div className="rounded-xl border border-[#a06bff]/40 bg-[#140b2a]/70 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-display text-sm tracking-wider flex items-center gap-2"><ListMusic size={16} className="text-[#a06bff]"/> MUSIC BANK <span className="text-[#a06bff]">v2</span></h3><span className="text-[10px] font-bold bg-[#a06bff]/20 text-[#cdb2ff] px-2 py-1 rounded-full">LOCKED-IN • AUDIOMACK + TIKTOK ONLY</span></div>
          <div className="grid sm:grid-cols-2 gap-2 mt-3">
            {(["Audiomack","TikTok Sounds"] as const).map(provider=>{ const connected=!!connectedProviders[provider]; const isAudio=provider==="Audiomack"; return <div key={provider} className="rounded-lg border border-white/10 bg-black/30 p-2.5"><button onClick={()=>toggleConnect(provider)} className={`w-full py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2 ${connected?"bg-[#00ff9d] text-black":"text-black "+(isAudio?"bg-[#ff7a1a]":"bg-[var(--cyan)]")}`}>{connected?<><CheckCircle2 size={17}/> {provider} • CONNECTED</>:<>Connect {provider}</>}</button>{connected && <div className="mt-2"><label className="text-[10px] tracking-widest text-white/55 font-bold">{provider.toUpperCase()} PLAYLISTS</label><select value={headerPlaylist[provider]} onChange={e=>{ setHeaderPlaylist(h=>({...h,[provider]:e.target.value})); setSelectedProvider(provider); }} aria-label={`${provider} playlists`}>{MUSIC_PLAYLISTS.filter(p=>p.provider===provider).map(p=><option key={p.id} value={p.id}>{p.name} • {p.trackCount} tracks</option>)}</select><button onClick={()=>setSelectedProvider(provider)} className="mt-2 w-full bg-white/10 hover:bg-white/15 text-xs font-bold py-2 rounded-lg">Open {provider} Playlist Loader ↓</button></div>}</div>; })}
          </div>
          <div className="mt-3 rounded-lg bg-[#ffd400]/10 border border-[#ffd400]/30 p-2.5 flex gap-2"><ShieldAlert size={18} className="text-[#ffd400] shrink-0 mt-0.5"/><div className="min-w-0"><p className="text-[11px] leading-relaxed text-[#ffe98a]"><b>Personal iTunes / Spotify / YouTube Music BLOCKED for LIVE broadcast</b> — Private listening only. Use Audiomack or TikTok Sounds to stay safe.</p><div className="flex flex-wrap gap-1.5 mt-2">{["Spotify","iTunes","YouTube Music"].map(s=><button key={s} onClick={()=>blockAttempt(s)} className="text-[10px] font-bold bg-[#ff3b5c]/15 text-[#ff8aa0] border border-[#ff3b5c]/40 px-2 py-1 rounded-full">Try {s} → BLOCK</button>)}</div></div></div>
          <div className="mt-3 rounded-lg bg-black/40 border border-white/10 px-3 py-2.5 flex items-center gap-2 min-w-0"><Music size={16} className="text-[#a06bff] shrink-0"/>{nowPlaying ? <div className="min-w-0"><div className="text-xs font-bold truncate">♪ Now Playing: {nowPlaying.track} — {nowPlaying.artist}</div><div className="text-[11px] text-[#00ff9d]">via {nowPlaying.provider} (Licensed) • Pad {nowPlaying.id} • {musicVol[nowPlaying.id]}%</div><div className="flex items-end gap-1 h-4 mt-1">{Array.from({length:22}).map((_,i)=>(<span key={i} className="eq-bar flex-1 rounded-t bg-[#a06bff]" style={{height:"100%", animationDelay:`${i*0.06}s`}}/>))}</div></div> : <span className="text-xs text-white/55">No music playing — tap Play on a Music Pad below.</span>}</div>
          {musicMsg && <p className="text-xs text-[#00ff9d] mt-2">{musicMsg}</p>}
        </div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-wrap gap-3 sm:gap-4">
            <Knob label="MIC VOLUME" value={knobs.mic} onChange={v=>setKnobs(k=>({...k,mic:v}))} accent="#00ff9d"/>
            <Knob label="MUSIC" value={knobs.music} onChange={v=>setKnobs(k=>({...k,music:v}))} accent="#00e5ff"/>
            <Knob label="ECHO" value={knobs.echo} onChange={v=>setKnobs(k=>({...k,echo:v}))} accent="#ff2d78"/>
            <Knob label="PITCH / VOICE" value={knobs.pitch} onChange={v=>setKnobs(k=>({...k,pitch:v}))} accent="#a06bff" sub={voice}/>
          </div>
          <div className="flex-1 min-w-[210px] max-w-[360px] rounded-xl border border-[#242b3f] bg-black/30 p-3">
            <div className="flex justify-between text-[10px] tracking-widest text-white/60"><span>MIC</span><span className={micLive?"text-[#00ff9d]":"text-white/40"}>{micLive?"SPEAKING":"IDLE"}</span></div>
            <div className="flex items-end gap-1 h-10 mt-1">{Array.from({length:18}).map((_,i)=>(<span key={i} className="eq-bar flex-1 rounded-t" style={{height:"100%", animationDelay:`${i*0.07}s`, animationDuration:`${0.5+((i*7)%5)*0.12}s`, background: micLive && knobs.mic>5 ? (i>13?"#ff2d78":i>8?"#ffd400":"#00ff9d"):"#1d2536"}}/>))}</div>
            <div className="flex justify-between text-[10px] tracking-widest text-white/60 mt-3"><span>MUSIC {duck&&micLive?"• DUCKED":""}</span><span>{musicLevel}%</span></div>
            <div className="flex items-end gap-1 h-10 mt-1">{Array.from({length:18}).map((_,i)=>(<span key={i} className="eq-bar flex-1 rounded-t" style={{height:"100%", animationDelay:`${i*0.11}s`, animationDuration:`${0.6+((i*5)%4)*0.13}s`, background: musicLevel>5 ? (i>13?"#ff2d78":i>8?"#a06bff":"#00e5ff"):"#1d2536"}}/>))}</div>
            <button onClick={()=>setMicLive(!micLive)} className="mt-3 w-full text-[11px] font-bold py-1.5 rounded-lg bg-white/10 hover:bg-white/15">{micLive?"Pause mic simulation":"Simulate mic speech"}</button>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2"><h3 className="font-display text-sm tracking-wider flex items-center gap-2"><Zap size={16} className="text-[#ffd400]"/> SOUND PADS <span className="text-white/40 font-sans font-normal text-xs">• drag knobs • keys 1–9, Q/W/E</span></h3><span className="font-mono2 text-xs text-[#00ff9d]">{totalFires} FIRED</span></div>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 sm:gap-2.5">
            {PADS.map(p=>(
              <div key={p.id} className={`pad ${fired===p.id?"fired":""}`} style={{boxShadow: fired===p.id?`0 0 28px ${p.color}99`:`inset 0 0 18px ${p.color}14`}}>
                <button onClick={()=>fire(p)} className="w-full text-left" aria-label={`Fire ${p.name}`}>
                  <div className="flex items-start justify-between"><span className="text-xl leading-none">{p.emoji}</span><span className="font-mono2 text-[10px] px-1.5 py-0.5 rounded bg-black/50 border border-white/15">{p.hotkey}</span></div>
                  <div className="font-bold text-[12px] sm:text-[13px] mt-2 leading-tight min-h-[28px]">{p.name}</div>
                  <div className="text-[10px] text-white/50 leading-tight">{p.desc}</div>
                  <div className="mt-2 text-[10px] font-bold" style={{color:p.color}}>{fired===p.id?"● FIRED": counts[p.id] ? `${counts[p.id]}× FIRED` : "READY"}</div>
                </button>
                <label className="flex items-center gap-1 mt-1.5 text-[9px] text-white/45"><Volume2 size={11}/> <input aria-label={`${p.name} volume`} type="range" min={0} max={100} value={padVol[p.id]} onChange={e=>setPadVol(v=>({...v,[p.id]:Number(e.target.value)}))}/><span className="font-mono2">{padVol[p.id]}</span></label>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2"><h3 className="font-display text-sm tracking-wider flex items-center gap-2"><ListMusic size={16} className="text-[#a06bff]"/> MUSIC PADS <span className="text-white/40 font-sans font-normal text-xs">• licensed only</span></h3><span className="font-mono2 text-xs text-[#a06bff]">{playingMusic?`PLAYING ${playingMusic}`:"6 PADS READY"}</span></div>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-2.5">
            {musicPads.map(p=>{ const playing=playingMusic===p.id; const isAudio=p.provider==="Audiomack"; return <div key={p.id} className="pad !border-[#a06bff]/50" style={{boxShadow: playing?`0 0 26px rgba(160,107,255,.55)`:"inset 0 0 18px rgba(160,107,255,.14)"}}><div className="flex items-start justify-between gap-1"><span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isAudio?"bg-[#ff7a1a] text-black":"bg-[var(--cyan)] text-black"}`}>{isAudio?"Audiomack":"TikTok"}</span><span className="font-mono2 text-[10px] px-1.5 py-0.5 rounded bg-black/50 border border-white/15">{p.id}</span></div><div className="font-bold text-[13px] mt-2 leading-tight min-h-[34px]">{p.playlist}</div><div className="text-[11px] text-white/60 leading-tight">♪ {p.track} — {p.artist}</div><div className="text-[10px] text-white/50 mt-1">{p.trackCount} tracks • {p.provider}</div>{playing && <div className="flex items-end gap-1 h-5 mt-2">{Array.from({length:16}).map((_,i)=>(<span key={i} className="eq-bar flex-1 rounded-t bg-[#a06bff]" style={{height:"100%", animationDelay:`${i*0.08}s`}}/>))}</div>}<div className="flex gap-1.5 mt-2"><button onClick={()=>playMusicPad(p)} className={`flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 ${playing?"bg-[#a06bff] text-white":"bg-white text-black"}`}>{playing?<><Pause size={13}/> Pause</>:<><Play size={13}/> Play</>}</button><button onClick={()=>{ setSelectedProvider(p.provider); setMusicMsg(`Choose a ${p.provider} playlist to load to Pad ${p.id}.`); }} className="flex-1 bg-white/10 hover:bg-white/15 text-[11px] font-bold py-2 rounded-lg">Load to Pad</button></div><label className="flex items-center gap-1 mt-2 text-[9px] text-white/45"><Volume2 size={11}/> <input aria-label={`${p.playlist} volume`} type="range" min={0} max={100} value={musicVol[p.id]} onChange={e=>setMusicVol(v=>({...v,[p.id]:Number(e.target.value)}))}/><span className="font-mono2">{musicVol[p.id]}</span></label></div>; })}
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-black/25 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-display text-sm tracking-wider flex items-center gap-2"><ListMusic size={16} className="text-[#00e5ff]"/> PLAYLIST LOADER</h3><div className="flex gap-1.5">{(["Audiomack","TikTok Sounds"] as const).map(pr=><button key={pr} onClick={()=>setSelectedProvider(pr)} className={`text-[11px] font-bold px-2.5 py-1.5 rounded-full ${selectedProvider===pr?"bg-[var(--cyan)] text-black":"bg-white/10"}`}>{pr}</button>)}</div></div>
          {!selectedProvider && <p className="text-xs text-white/55 mt-2">Connect Audiomack or TikTok Sounds above — or tap a provider here — to open its playlists.</p>}
          {selectedProvider && <div className="grid sm:grid-cols-3 gap-2 mt-3">{MUSIC_PLAYLISTS.filter(p=>p.provider===selectedProvider).map(pl=>(<div key={pl.id} className="rounded-lg border border-white/10 bg-black/30 p-2.5"><div className="flex items-center justify-between gap-1"><b className="text-xs leading-tight">{pl.name}</b><span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${pl.provider==="Audiomack"?"bg-[#ff7a1a] text-black":"bg-[var(--cyan)] text-black"}`}>{pl.provider}</span></div><div className="text-[10px] text-white/50 mt-0.5">{pl.trackCount} tracks • Licensed for LIVE</div><ol className="mt-2 space-y-1 text-[11px] text-white/70">{pl.tracks.map(t=><li key={t.title} className="truncate">♪ {t.title} <span className="text-white/40">— {t.artist}</span></li>)}</ol><label className="block text-[10px] text-white/55 mt-2">Load to pad<select value={loadTargets[pl.id]||"M1"} onChange={e=>setLoadTargets(s=>({...s,[pl.id]:e.target.value}))} aria-label={`Load ${pl.name} to pad`}>{musicPads.map(mp=><option key={mp.id} value={mp.id}>{mp.id} • {mp.playlist}</option>)}</select></label><button onClick={()=>loadPlaylistToPad(pl)} className="w-full mt-2 bg-[#a06bff] hover:bg-[#b07bff] text-white text-xs font-bold py-2 rounded-lg">Load to Pad {loadTargets[pl.id]||"M1"}</button></div>))}</div>}
        </div>

        <div className="grid md:grid-cols-2 gap-3">
          <div className="rounded-xl border border-[#242b3f] bg-black/20 p-3">
            <div className="text-[11px] tracking-widest font-bold text-white/70 mb-2 flex items-center gap-2"><Wand2 size={14} className="text-[#a06bff]"/> VOICE EFFECTS</div>
            <div className="flex flex-wrap gap-2">{EFFECTS.map(f=>{ const on=!!effects[f]; return <button key={f} onClick={()=>setEffects(e=>({...e,[f]:!e[f]}))} className={`px-3 py-2 rounded-full text-xs font-bold border ${on?"bg-[#a06bff] text-white border-[#a06bff] shadow-[0_0_18px_rgba(160,107,255,.45)]":"bg-white/5 text-white/70 border-white/10"}`}>{f} {on?"• ON":""}</button>; })}</div>
            <div className="text-[11px] text-white/50 mt-2">Voice: <b className="text-[#a06bff]">{voice}</b> • Active: {Object.entries(effects).filter(([,v])=>v).map(([k])=>k).join(", ") || "None"}</div>
          </div>
          <div className="rounded-xl border border-[#242b3f] bg-black/20 p-3">
            <div className="flex items-center justify-between"><div className="text-[11px] tracking-widest font-bold text-white/70 flex items-center gap-2"><Activity size={14} className="text-[#00ff9d]"/> REACTION MIXER</div><button onClick={()=>setAutoReactions(!autoReactions)} className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${autoReactions?"bg-[#00ff9d] text-black":"bg-white/10"}`}>{autoReactions?"AUTO • ON":"AUTO • OFF"}</button></div>
            <div className="mt-2 text-xs text-white/60">Gifts + likes fire sounds automatically. <span className="text-white">Rose ×12 → Applause</span></div>
            <label className="flex items-center gap-2 text-[11px] mt-3">Sensitivity <input type="range" min={0} max={100} value={sensitivity} onChange={e=>setSensitivity(Number(e.target.value))}/><span className="font-mono2">{sensitivity}%</span></label>
            <div className="mt-2 flex gap-2"><button onClick={()=>{const p=PADS.find(x=>x.name==="Gift Ding")!; fire(p,"@demo • Galaxy");}} className="flex-1 bg-[#ffd400] text-black text-xs font-bold py-2 rounded-lg">Test Gift</button><button onClick={()=>{const p=PADS.find(x=>x.name==="Cash Register")!; fire(p,"@demo • Shop");}} className="flex-1 bg-white/10 text-xs font-bold py-2 rounded-lg">Test Sale</button></div>
          </div>
        </div>

        <div className="rounded-xl border border-[#242b3f] bg-black/20 p-3">
          <div className="flex items-center justify-between gap-2"><span className="font-display text-xs tracking-wider">MASTER</span><span className="font-mono2 text-xs">{muted?"MUTED":`${master}%`}</span></div>
          <div className="flex items-center gap-3 mt-2"><VolumeX size={18} className={muted?"text-[#ff3b5c]":"text-white/40"}/><input aria-label="Master volume" type="range" min={0} max={100} value={master} onChange={e=>setMaster(Number(e.target.value))}/><Volume2 size={18}/><button onClick={()=>setMuted(!muted)} className={`px-3 py-2 rounded-lg text-xs font-bold whitespace-nowrap ${muted?"bg-[#ff3b5c] text-white":"bg-white/10"}`}>{muted?"UNMUTE":"MUTE ALL"}</button></div>
          <label className="flex items-center justify-between mt-3 text-xs cursor-pointer"><span className="flex items-center gap-2"><Mic size={14} className="text-[#00ff9d]"/> Duck music when speaking</span><input type="checkbox" checked={duck} onChange={e=>setDuck(e.target.checked)} className="w-4 h-4 accent-[#00ff9d]"/></label>
          {playing && <div className="mt-3 flex items-center gap-2 text-xs bg-[#00e5ff]/10 border border-[#00e5ff]/30 rounded-lg px-3 py-2"><span className="w-2 h-2 rounded-full bg-[#00e5ff] blink"/> Now playing: <b>{playing}</b> <span className="text-white/50">→ TikTok via Web OBS Audio Mixer</span></div>}
        </div>
      </div>}
    </section>
  );

  return (
    <div className="mixer-root overflow-x-clip" data-safe-area-inset-root style={{boxSizing:"border-box", paddingTop:"var(--safe-area-inset-top)", minHeight: floaterOnly ? undefined : "100vh", background: floaterOnly ? "transparent" : "radial-gradient(900px 400px at 15% -5%, rgba(0,229,255,.14), transparent), radial-gradient(800px 380px at 90% 5%, rgba(255,45,120,.12), transparent), var(--bg)"}}>
      {floaterOnly ? null : <header data-safe-area-sticky-top style={{top:"var(--safe-area-inset-top)"}} className="sticky z-40 border-b border-[#242b3f] bg-[#070a12]/95 backdrop-blur">
        <div className="max-w-[1280px] mx-auto px-3 sm:px-5 py-3 flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 min-w-0"><div className="w-9 h-9 rounded-xl bg-[#ff2d78] grid place-items-center font-display text-lg shadow-[0_0_22px_rgba(255,45,120,.6)]">T</div><div className="leading-none"><div className="font-display text-lg sm:text-xl">TIKCAST <span className="neon-cyan">LIVE</span></div><div className="text-[10px] tracking-[.2em] text-white/50">FLOATING SOUND CARD MIXER</div></div></div>
          <Link href="/command-center" className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#00e5ff]/35 bg-[#00e5ff]/10 px-3 py-2 text-[12px] font-bold text-[#00e5ff]">Command Center</Link>
          <Link href="/web-obs" className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-[12px] font-bold">Web OBS</Link>
          <span className="hidden sm:inline-flex items-center gap-1.5 bg-[#ff2d78] text-white text-[11px] font-bold px-2.5 py-1 rounded-full"><span className="w-1.5 h-1.5 bg-white rounded-full blink"/>ON AIR</span>
          <span className="hidden md:inline text-xs text-white/50">• 1,284 watching • {totalFires} reactions fired</span>
          <div className="ml-auto flex items-center gap-2">
            <button onClick={()=>{setFloating(true); setMinimized(false); setPos({x:18,y:96});}} className="bg-[var(--cyan)] text-black text-xs sm:text-sm font-bold px-3 py-2 rounded-lg flex items-center gap-1.5"><Airplay size={16}/> POP OUT FLOATER</button>
            <button onClick={()=>setFloating(!floating)} className="bg-white/10 text-xs sm:text-sm font-bold px-3 py-2 rounded-lg">{floating?"DOCK":"UNDOCK"}</button>
            <button onClick={()=>setMinimized(!minimized)} className="bg-white/10 px-2.5 py-2 rounded-lg" aria-label="Minimize floater"><ChevronDown size={16}/></button>
          </div>
        </div>
        <div className="overflow-hidden border-t border-white/5 bg-black/30"><div className="marquee whitespace-nowrap text-[11px] py-1 text-white/55 w-max"><span className="px-4">🎁 Galaxy → Gift Ding &nbsp; 👏 Rose ×12 → Applause &nbsp; 🛒 Shop sale → Cash Register &nbsp; ➕ New follow → Follow Alert &nbsp; • &nbsp; 🎁 Galaxy → Gift Ding &nbsp; 👏 Rose ×12 → Applause &nbsp; 🛒 Shop sale → Cash Register &nbsp; ➕ New follow → Follow Alert</span></div></div>
      </header>}
      {floaterOnly ? null : <main className="max-w-[1280px] mx-auto px-3 sm:px-5 py-4 sm:py-6 space-y-5">
        {!floating && <div className="space-y-2">{floater}<p className="text-center text-xs text-white/50">Docked in the dashboard. Press <b className="text-[var(--cyan)]">POP OUT FLOATER</b> to float it over any screen.</p></div>}

        <section className="grid lg:grid-cols-[1.35fr_.85fr] gap-4">
          <div className="panel overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#242b3f]"><span className="font-display text-sm tracking-wider flex items-center gap-2"><Clapperboard size={16} className="text-[#ff2d78]"/> COMMAND CENTER • PREVIEW</span><span className="text-xs bg-[#ff2d78] px-2 py-0.5 rounded-full font-bold">LIVE</span></div>
            <div className="relative aspect-[16/8] sm:aspect-[16/7] bg-[radial-gradient(circle_at_50%_40%,#2a1240,#0a0716_70%)] flex items-center justify-center overflow-hidden">
              <div className="text-center px-4"><div className="text-5xl mb-2">🎙️</div><div className="font-display text-2xl sm:text-4xl leading-none">TONIGHT: <span className="neon-pink">THE DROP</span></div><p className="text-white/60 text-xs sm:text-sm mt-2">Your floater sits on top of this preview. Drag it anywhere — it stays live.</p></div>
              <div className="absolute top-3 left-3 bg-black/60 px-2 py-1 rounded text-[11px]">👁 1,284</div><div className="absolute top-3 right-3 bg-black/60 px-2 py-1 rounded text-[11px]">❤️ 8,412</div>
              <div className="absolute bottom-3 left-3 right-3 flex gap-2"><span className="flex-1 bg-black/60 rounded-lg px-3 py-2 text-xs text-white/50">Say something nice…</span><span className="bg-[#ff2d78] px-3 py-2 rounded-lg text-xs font-bold">Send</span></div>
            </div>
            <div className="p-3 grid grid-cols-3 gap-2 text-center"><div className="bg-black/25 rounded-lg p-2"><div className="font-display text-lg text-[#00e5ff]">1,284</div><div className="text-[10px] text-white/50">WATCHING</div></div><div className="bg-black/25 rounded-lg p-2"><div className="font-display text-lg text-[#00ff9d]">{totalFires}</div><div className="text-[10px] text-white/50">SOUNDS FIRED</div></div><div className="bg-black/25 rounded-lg p-2"><div className="font-display text-lg text-[#ffd400]">{feed.length}</div><div className="text-[10px] text-white/50">LIVE EVENTS</div></div></div>
          </div>

          <div className="panel p-4">
            <div className="flex items-center justify-between"><h2 className="font-display text-sm tracking-wider flex items-center gap-2"><Bell size={16} className="text-[#00e5ff]"/> LIVE REACTIONS</h2><span className={`text-[10px] font-bold px-2 py-1 rounded-full ${autoReactions?"bg-[#00ff9d]/15 text-[#00ff9d]":"bg-white/10 text-white/60"}`}>{autoReactions?"AUTO-FIRING":"PAUSED"}</span></div>
            <div className="mt-3 space-y-2 max-h-[300px] overflow-y-auto thin-scroll pr-1">
              {feed.map(f=>(<div key={f.id} className="slide-in flex gap-2.5 bg-black/25 border border-white/5 rounded-xl p-2.5"><span className="w-8 h-8 shrink-0 rounded-full bg-[#1a2340] grid place-items-center text-sm">{f.who==="You"?"🎛️":"🎁"}</span><div className="min-w-0"><div className="text-xs font-bold truncate">{f.who}</div><div className="text-xs text-white/60">{f.text}</div><div className="text-[11px] text-[#00e5ff] mt-0.5">→ {f.sound} • {f.time}</div></div></div>))}
            </div>
            <div className="mt-3 rounded-xl bg-[#00ff9d]/10 border border-[#00ff9d]/25 p-3 text-xs"><b className="text-[#00ff9d]">Mapping in action:</b> gifts pick a sound from your Gift Mapping below. Turn Auto-Reactions off to fire pads by hand.</div>
          </div>
        </section>

        <section className="panel p-4" aria-label="Music Bank architecture and terminal log">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-display tracking-wider flex items-center gap-2"><ListMusic size={18} className="text-[#a06bff]"/> MUSIC BANK v2 • API ARCHITECTURE</h2><span className="text-[10px] font-bold bg-[#00ff9d]/15 text-[#00ff9d] px-2 py-1 rounded-full">AUDIOMACK + TIKTOK SOUNDS ONLY</span></div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 mt-3">
            {[
              ["music_providers","provider • access_token_encrypted • is_connected","Audiomack ✓ / TikTok Sounds ✓"],
              ["music_tracks","title • artist • source audiomack / tiktok_sounds • file_url • license • is_cleared_for_live = true","Only cleared tracks stream"],
              ["music_playlists","id • provider • name • track_count","3 playlists per provider"],
              ["music_playlist_items","playlist_id • track_id • position","3 tracks shown per playlist"],
            ].map(([t,cols,note])=>(<div key={t} className="rounded-xl border border-white/10 bg-black/25 p-3"><div className="font-mono2 text-[11px] font-bold text-[#00e5ff] break-words">{t}</div><p className="text-[11px] text-white/60 mt-1.5 leading-relaxed break-words">{cols}</p><p className="text-[10px] text-[#00ff9d] mt-1.5">{note}</p></div>))}
          </div>
          <div className="mt-3 rounded-xl border border-white/10 bg-black/20 p-3">
            <div className="text-[11px] font-bold tracking-widest text-white/60">OAUTH FLOW</div>
            <div className="flex flex-wrap items-center gap-1.5 mt-2 text-[11px] font-bold">{["User","Connect Audiomack OAuth","Token","Pull Playlists","Stream from CDN","Pad","Web OBS","TikTok LIVE"].map((s,i)=>(<span key={s} className="flex items-center gap-1.5"><span className="bg-[#ff7a1a]/15 text-[#ffb066] border border-[#ff7a1a]/40 px-2 py-1 rounded-full whitespace-nowrap">{s}</span>{i<7 && <span className="text-white/40">→</span>}</span>))}</div>
            <div className="flex flex-wrap items-center gap-1.5 mt-2 text-[11px] font-bold">{["User","Connect TikTok Sounds OAuth","Token","Pull Playlists","Stream from CDN","Pad","Web OBS","TikTok LIVE"].map((s,i)=>(<span key={s} className="flex items-center gap-1.5"><span className="bg-[var(--cyan)]/10 text-[#7af2ff] border border-[var(--cyan)]/40 px-2 py-1 rounded-full whitespace-nowrap">{s}</span>{i<7 && <span className="text-white/40">→</span>}</span>))}</div>
            <div className="mt-3 rounded-lg bg-[#ff3b5c]/10 border border-[#ff3b5c]/35 p-2.5 flex flex-wrap items-center gap-2"><ShieldAlert size={16} className="text-[#ff3b5c]"/><p className="text-xs flex-1 min-w-[220px]"><b className="text-[#ff8aa0]">BLOCK RULE:</b> If source = itunes / spotify / youtube_music → <b>BLOCK with error.</b> Those sources are private listening only.</p><div className="flex flex-wrap gap-1.5">{["Spotify","iTunes","YouTube Music"].map(s=><button key={s} onClick={()=>blockAttempt(s)} className="text-[11px] font-bold bg-[#ff3b5c] text-white px-2.5 py-1.5 rounded-lg">Block {s}</button>)}</div></div>
          </div>
          <div className="mt-3 rounded-xl border border-white/10 bg-black/40 p-3">
            <div className="flex items-center justify-between gap-2"><h3 className="font-display text-sm tracking-wider flex items-center gap-2"><Activity size={15} className="text-[#00ff9d]"/> TERMINAL LOG</h3><button onClick={()=>setTerminalLogs(["[SYSTEM] Log cleared"])} className="text-[11px] font-bold bg-white/10 px-2.5 py-1.5 rounded-lg">Clear log</button></div>
            <div className="mt-2 space-y-1 max-h-[180px] overflow-y-auto thin-scroll font-mono2 text-[11px] leading-relaxed">{terminalLogs.map((l,i)=>(<div key={i} className={l.includes("[BLOCK]")?"text-[#ff8aa0]":l.includes("[MUSIC]")?"text-[#cdb2ff]":"text-white/70"}>{l}</div>))}</div>
            <p className="text-[11px] text-white/45 mt-2">Connect a provider, load a playlist, or press a Block button to add a new log line.</p>
          </div>
        </section>

        <section className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="panel p-4">
            <h2 className="font-display tracking-wider flex items-center gap-2"><Disc3 size={18} className="text-[#00e5ff]"/> SOUND LIBRARY</h2>
            <p className="text-xs text-white/50 mt-1">Search the built-in pack, plus sounds you save. Saved sounds persist for this app.</p>
            <div className="flex gap-2 mt-3"><div className="relative flex-1"><Search size={15} className="absolute left-2.5 top-2.5 text-white/40"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search sounds…" className="!pl-8" aria-label="Search sounds"/></div><select value={cat} onChange={e=>setCat(e.target.value)} className="!w-[118px]" aria-label="Filter by category"><option>All</option><option>Reactions</option><option>DJ</option><option>Alerts</option><option>Comedy</option><option>Shop</option></select></div>
            <div className="mt-3 space-y-1.5 max-h-[290px] overflow-y-auto thin-scroll pr-1">{filtered.map((s:any,i)=>(<div key={i} className="flex items-center gap-2 bg-black/25 rounded-lg px-2.5 py-2"><span className="w-7 h-7 rounded bg-white/10 grid place-items-center"><Play size={12}/></span><div className="flex-1 min-w-0"><div className="text-xs font-bold truncate">{s.name} {s.saved&&<span className="text-[#00ff9d]">• SAVED</span>}</div><div className="text-[10px] text-white/45">{s.cat} • {s.len} • {s.uses} uses</div></div><button onClick={()=>{const p=PADS.find(x=>s.name.includes(x.name)); if(p) fire(p); else setToast(`Playing: ${s.name}`);}} className="text-[11px] font-bold bg-white/10 px-2 py-1 rounded">Fire</button>{s.saved&&<button onClick={()=>deleteCustom(s.id)} className="p-1.5 text-white/50 hover:text-[#ff3b5c]" aria-label={`Delete ${s.name}`}><Trash2 size={14}/></button>}</div>))}
            {filtered.length===0 && <p className="text-xs text-white/50 py-6 text-center">No sounds match. Try another search or category.</p>}</div>
            <div className="mt-3 border-t border-white/10 pt-3"><div className="text-[11px] font-bold tracking-widest text-white/60">ADD CUSTOM SOUND</div><div className="flex gap-2 mt-2"><input value={customName} onChange={e=>setCustomName(e.target.value)} placeholder="Name your sound, e.g. Crowd Gasp" aria-label="Custom sound name"/><select value={customCat} onChange={e=>setCustomCat(e.target.value)} className="!w-[128px]" aria-label="Custom sound category"><option>Reactions</option><option>DJ</option><option>Alerts</option><option>Comedy</option><option>Shop</option></select><button onClick={createCustom} disabled={busy} className="bg-[#00ff9d] text-black font-bold px-3 rounded-lg flex items-center gap-1 shrink-0 disabled:opacity-50"><Plus size={15}/> Add</button></div><p className="text-[11px] text-white/40 mt-1.5">Photo and audio uploads are not available yet — add a named sound to your library instead.</p>{saveMsg && <p className="text-xs text-[#00ff9d] mt-1.5">{saveMsg}</p>}{loadError && <p className="text-xs text-[#ffd400] mt-1.5">{loadError}</p>}</div>
          </div>

          <div className="panel p-4">
            <h2 className="font-display tracking-wider flex items-center gap-2"><Settings2 size={18} className="text-[#a06bff]"/> SETTINGS</h2>
            <div className="mt-3"><div className="text-[11px] font-bold tracking-widest text-white/60">GIFT MAPPING</div><div className="space-y-2 mt-2 max-h-[210px] overflow-y-auto thin-scroll pr-1">{GIFTS.map(g=>(<label key={g} className="flex items-center gap-2 text-xs"><span className="w-[112px] shrink-0 flex items-center gap-1.5"><Gift size={13} className="text-[#ffd400]"/>{g}</span><span className="text-white/40">→</span><select value={giftMap[g]} onChange={e=>setGiftMap(m=>({...m,[g]:e.target.value}))} aria-label={`${g} maps to`}>{PADS.map(p=><option key={p.id} value={p.name}>{p.name}</option>)}</select></label>))}</div></div>
            <div className="mt-4 border-t border-white/10 pt-3"><div className="text-[11px] font-bold tracking-widest text-white/60">HOTKEYS</div><div className="grid grid-cols-2 gap-1.5 mt-2 text-[11px]">{PADS.map(p=>(<button key={p.id} onClick={()=>fire(p)} className="flex justify-between bg-black/25 rounded px-2 py-1.5 hover:bg-black/40"><span>{p.name}</span><kbd className="font-mono2 bg-white/10 px-1.5 rounded">{p.hotkey}</kbd></button>))}</div></div>
            <label className="flex items-center justify-between mt-4 text-xs bg-black/25 rounded-lg px-3 py-2.5"><span>Auto-duck music when speaking</span><input type="checkbox" checked={duck} onChange={e=>setDuck(e.target.checked)} className="w-4 h-4 accent-[#00ff9d]"/></label>
          </div>

          <div className="panel p-4 md:col-span-2 lg:col-span-1">
            <h2 className="font-display tracking-wider flex items-center gap-2"><Sparkles size={18} className="text-[#ffd400]"/> SAVE THIS MIX</h2>
            <p className="text-xs text-white/50 mt-1">Save knobs, effects, master, ducking and gift mapping as a preset you can reload later.</p>
            <div className="flex gap-2 mt-3"><input value={presetName} onChange={e=>setPresetName(e.target.value)} placeholder="Preset name, e.g. Hype Night" aria-label="Preset name"/><button onClick={savePreset} disabled={busy} className="bg-[var(--cyan)] text-black font-bold px-3 rounded-lg shrink-0 disabled:opacity-50">Save</button></div>
            <div className="mt-3 space-y-2 max-h-[280px] overflow-y-auto thin-scroll pr-1">{presets.length===0 && <p className="text-xs text-white/45 bg-black/20 rounded-lg p-3">No presets saved yet. Dial in a mix, then save it here.</p>}{presets.map((r:any)=>(<div key={r.id} className="flex items-center gap-2 bg-black/25 rounded-lg px-3 py-2.5"><div className="flex-1 min-w-0"><div className="text-xs font-bold truncate">{r.value?.name}</div><div className="text-[10px] text-white/45">Master {r.value?.master}% • Mic {r.value?.knobs?.mic}% • Music {r.value?.knobs?.music}%</div></div><button onClick={()=>applyPreset(r)} className="text-[11px] font-bold bg-white/10 px-2.5 py-1.5 rounded-lg">Load</button></div>))}</div>
            <div className="mt-4 rounded-xl bg-[#ff2d78]/10 border border-[#ff2d78]/25 p-3"><div className="text-xs font-bold flex items-center gap-1.5"><Flame size={14} className="text-[#ff2d78]"/> HOW IT WORKS</div><ol className="mt-2 space-y-2 text-xs text-white/65"><li><b className="text-white">1. Pop out floater</b> — lift the DJ20 card off the dashboard.</li><li><b className="text-white">2. Drag over any screen</b> — park it where your hand can reach it.</li><li><b className="text-white">3. Fire pads live</b> — sound routes to TikTok via the Web OBS Audio Mixer.</li></ol></div>
          </div>
        </section>

        <section className="grid sm:grid-cols-3 gap-3 pb-4">
          {[["01","Pop Out Floater","Lift the sound card off the dashboard into its own floating window."],["02","Drag Over Any Screen","Park it beside your preview, chat, or shop panel."],["03","Fire Pads Live","Tap a pad — the reaction lands in your live show instantly."]].map(([n,t,d])=>(<div key={n} className="panel p-4"><div className="font-display text-2xl neon-cyan">{n}</div><h3 className="font-bold mt-1">{t}</h3><p className="text-xs text-white/55 mt-1 leading-relaxed">{d}</p></div>))}
        </section>
      </main>}
      {(floating || floaterOnly) && <div className="fixed z-50 pointer-events-none" style={{left:pos.x, top:pos.y, width:"min(860px, calc(100vw - 24px))"}}><div className="pointer-events-auto max-h-[calc(100vh-110px)] overflow-y-auto thin-scroll rounded-[18px]">{floater}</div></div>}
      {toast && <div role="status" className="fixed left-1/2 -translate-x-1/2 bottom-5 z-[60] bg-[#00e5ff] text-black font-bold text-sm px-4 py-2.5 rounded-full shadow-[0_0_30px_rgba(0,229,255,.6)] flex items-center gap-2 max-w-[calc(100vw-24px)]"><Music size={16}/><span className="truncate">{toast}</span><button onClick={()=>setToast(null)} className="p-0.5" aria-label="Dismiss notification"><X size={15}/></button></div>}
      {floaterOnly ? null : <footer className="max-w-[1280px] mx-auto px-5 pb-8 text-center text-[11px] text-white/35 flex items-center justify-center gap-2"><Heart size={12} className="text-[#ff2d78]"/> TIKCAST LIVE • Licensed Music Bank • Audiomack + TikTok Sounds only • CDN stream • <SlidersHorizontal size={12}/> Drag the header to move the floater.</footer>}
    </div>
  );
}


export default FloatingSoundMixer;
