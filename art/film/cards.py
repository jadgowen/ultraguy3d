# The words between the pictures
from PIL import Image,ImageDraw,ImageFont
W,H=3840,1608
def f(sz,w): 
    x=ImageFont.truetype('/System/Library/Fonts/SFNSMono.ttf',sz); x.set_variation_by_axes([w,w]); return x
def card(name,lines,sz=112,sp=26):
    im=Image.new('RGB',(W,H),(0,0,0)); d=ImageDraw.Draw(im); F=f(sz,700); y=H/2-len(lines)*sz*.8
    for t,c in lines:
        w=sum(d.textlength(q,font=F)+sp for q in t)-sp; x=(W-w)/2
        for q in t: d.text((x,y),q,font=F,fill=c); x+=d.textlength(q,font=F)+sp
        y+=sz*1.6
    im.save(f'cards/{name}.png')
card('one',[('THE WORLD USED TO BE FLAT.',(233,239,255))])
card('two',[('THEN, ONE MORNING,',(233,239,255)),('IT UNFOLDED.',(255,210,63))])
card('three',[('FOURTEEN BOSSES. ONE CANNON.',(233,239,255))])
F=f(10,700); print(ImageFont.truetype('/System/Library/Fonts/SFNSMono.ttf',10).get_variation_axes())
