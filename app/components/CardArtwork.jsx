'use client';
import {useState} from 'react';
import {cardArtworkCandidates} from '../../src/domain/card-art.mjs';
import './card-artwork.css';

export default function CardArtwork({card,form,fallback}){
  const sources=cardArtworkCandidates(card,form);
  return <Artwork key={sources.join('|')} sources={sources} fallback={fallback??card?.name?.split(/\s+/).map(word=>word[0]).join('').slice(0,2).toUpperCase()??'?'}/>;
}
function Artwork({sources,fallback}){
  const [index,setIndex]=useState(0);
  const source=sources[index];
  return <span className="card-artwork" data-artwork={source?'image':'fallback'} aria-hidden="true">{source?<img src={source} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setIndex(i=>i+1)}/>:<span className="card-artwork-fallback">{fallback}</span>}</span>;
}
