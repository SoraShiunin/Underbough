// The shell already provides the biome tone and current screen. There is
// no animation frame, save entry or network request for this feature.
const motes=document.createElement('div');
motes.id='drift';
motes.setAttribute('aria-hidden','true');
for(let i=0;i<12;i++){
  const bit=document.createElement('i');
  bit.style.left=(5+(i*29)%87)+'%';bit.style.top=(5+(i*17)%73)+'%';
  bit.style.animationDelay=(i%5*.28)+'s';
  bit.style.animationDuration=(4.4+i%4*.8)+'s';
  motes.append(bit);
}
shell.prepend(motes);
