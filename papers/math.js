(()=>{
const i=s=>`<mi>${s}</mi>`,o=s=>`<mo>${s}</mo>`,n=s=>`<mn>${s}</mn>`,r=(...a)=>`<mrow>${a.join('')}</mrow>`,sub=(a,b)=>`<msub>${a}${b}</msub>`,sup=(a,b)=>`<msup>${a}${b}</msup>`,frac=(a,b)=>`<mfrac>${a}${b}</mfrac>`,hat=a=>`<mover accent="true">${a}<mo>^</mo></mover>`,tilde=a=>`<mover accent="true">${a}<mo>~</mo></mover>`,text=s=>`<mtext>${s}</mtext>`,par=a=>r(o('('),a,o(')')),eq=o('='),plus=o('+'),minus=o('−'),gap='<mspace width="2em"/>';
const sy=sub(hat(i('σ')),i('y')),ey=sub(hat(i('ε')),i('y')),delta=r(i('ε'),minus,ey),y=hat(i('y')),L=s=>sub(i('L'),text(s)),theta=(s,k)=>k===undefined?sub(i('θ'),text(s)):`<msubsup>${i('θ')}${text(s)}${k}</msubsup>`;
const D=(a,b)=>r(i('D'),par(r(a,o(','),b))),d=r(i('d'),par(r(i('k'),o(','),i('l'))));
const expressions=[
 r(i('σ'),eq,frac(i('F'),sub(i('A'),n(0))),gap,i('ε'),eq,frac(r(i('Δ'),i('L')),sub(i('L'),n(0)))),
 r(y,eq,hat(i('E')),i('ε')),
 r(y,eq,sy,plus,hat(i('a')),o('['),n(1),minus,i('exp'),par(r(minus,hat(i('b')),par(delta))),o(']')),
 r(y,eq,sy,plus,hat(i('K')),sup(par(delta),hat(i('n')))),
 r(sub(i('x'),i('t')),eq,o('['),sub(i('ε'),i('t')),o(','),sub(i('P'),n(1)),o(','),sub(i('P'),n(2)),o(']'),gap,sub(i('X'),i('t')),eq,o('['),sub(i('x'),r(i('t'),minus,i('m'),plus,n(1))),o(','),o('…'),o(','),sub(i('x'),i('t')),o(']')),
 r(L('total'),eq,L('data'),plus,i('λ'),L('physics'),plus,L('aux')),
 r(L('aux'),eq,n('0.1'),sup(par(r(i('λ'),minus,n(1))),n(2))),
 r(sub(tilde(i('ε')),i('i')),eq,frac(sub(i('ε'),i('i')),r(i('max'),par(i('ε')))),gap,sub(tilde(i('σ')),i('i')),eq,frac(sub(i('σ'),i('i')),r(i('max'),par(i('σ'))))),
 r(d,eq,sup(par(r(sub(i('p'),i('k')),minus,sub(i('m'),i('l')))),n(2))),
 r(D(i('k'),i('l')),eq,d,plus,i('min'),o('{'),D(r(i('k'),minus,n(1)),i('l')),o(','),D(i('k'),r(i('l'),minus,n(1))),o(','),D(r(i('k'),minus,n(1)),r(i('l'),minus,n(1))),o('}')),
 r(text('AvgDTW'),eq,frac(n(1),r(i('Q'),i('R'))),`<munderover>${o('∑')}${r(i('q'),eq,n(1))}${i('Q')}</munderover>`,`<munderover>${o('∑')}${r(i('r'),eq,n(1))}${i('R')}</munderover>`,text('DTW'),par(r(sub(i('P'),i('q')),o(','),sub(i('M'),i('r'))))),
 r(theta('target',n(0)),eq,theta('source')),
 r(theta('target',r(i('k'),plus,n(1))),eq,theta('target',i('k')),minus,i('η'),o('∇'),L('target'),par(theta('target',i('k'))))
];
const keys=['σ = F / A₀　　ε = ΔL / L₀','ŷ = Ê ε','ŷ = σ̂ᵧ + â [1 − exp(−b̂(ε − ε̂ᵧ))]','ŷ = σ̂ᵧ + K̂ (ε − ε̂ᵧ)<sup>n̂</sup>','xₜ = [ εₜ, P₁, P₂ ]　　Xₜ = [ xₜ₋ₘ₊₁, …, xₜ ]','L<sub>total</sub> = L<sub>data</sub> + λ L<sub>physics</sub> + L<sub>aux</sub>','L<sub>aux</sub> = 0.1 (λ − 1)²','ε̃ᵢ = εᵢ / max(ε)　　σ̃ᵢ = σᵢ / max(σ)','d(k,l) = (pₖ − mₗ)²','D(k,l) = d(k,l) + min{D(k−1,l), D(k,l−1), D(k−1,l−1)}','AvgDTW = (1 / QR) Σ<sub>q=1…Q</sub> Σ<sub>r=1…R</sub> DTW(P<sub>q</sub>, M<sub>r</sub>)','θ<sub>target</sub><sup>0</sup> = θ<sub>source</sub>','θ<sub>target</sub><sup>k+1</sup> = θ<sub>target</sub><sup>k</sup> − η ∇L<sub>target</sub>(θ<sub>target</sub><sup>k</sup>)'];
window.mathEquation=s=>{const m=expressions[keys.indexOf(s)];return m?`<math xmlns="http://www.w3.org/1998/Math/MathML" display="block"><semantics>${m}<annotation encoding="text/plain">${s.replace(/<[^>]*>/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;')}</annotation></semantics></math>`:s};
})();
