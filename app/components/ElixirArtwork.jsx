'use client';
import {createContext,useContext,useEffect,useState} from 'react';
import './elixir-artwork.css';

const ElixirContext=createContext(null);

// Probe the optional local image once; every badge shares the result.
export function ElixirProvider({src,children}){
 const [loaded,setLoaded]=useState(null);
 useEffect(()=>{if(!src)return;let active=true;const img=new Image();img.onload=()=>{if(active)setLoaded(src)};img.onerror=()=>{if(active)setLoaded(null)};img.src=src;return()=>{active=false;img.onload=null;img.onerror=null}},[src]);
 return <ElixirContext.Provider value={loaded===src?loaded:null}>{children}</ElixirContext.Provider>;
}

export function ElixirBadge({value}){
 const src=useContext(ElixirContext);
 return <span className="cost elixir-badge" data-elixir-artwork={src?'custom':'fallback'} aria-label={value==null?'Variable or unavailable elixir cost':`${value} elixir`} style={src?{backgroundImage:`url(${src})`}:undefined}>{value??'?'}</span>;
}

export function ElixirIcon(){
 const src=useContext(ElixirContext);
 return <span className="elixir-icon" data-elixir-artwork={src?'custom':'fallback'} aria-hidden="true" style={src?{backgroundImage:`url(${src})`}:undefined}>{src?null:'◆'}</span>;
}
