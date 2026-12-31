from pathlib import Path
from html.parser import HTMLParser
from collections import Counter
from urllib.parse import urlsplit, parse_qs
class Links(HTMLParser):
    def __init__(self):
        super().__init__(); self.links=[]; self.all_links=[]
    def handle_starttag(self,tag,attrs):
        if tag=="a":
            attrs=dict(attrs)
            self.all_links.append(attrs)
            if "data-hotel-provider" in attrs: self.links.append(attrs)
for lang in ("en","ja","ko"):
    path=("" if lang=="en" else lang+"/")+"guide/cheaper-hotel-booking-china.html"
    html=Path(path).read_text()
    now=Links()
    now.feed(html)
    assert len(now.links)==6,(lang,len(now.links))
    assert Counter((a["data-hotel-provider"],a["data-hotel-placement"]) for a in now.links)==Counter((p,q) for p in ("trip","agoda","whatsapp") for q in ("top","body"))
    for a in now.links:
        assert a["data-hotel-lang"]==lang
        provider=a["data-hotel-provider"]
        url=urlsplit(a["href"])
        args=parse_qs(url.query)
        if provider=="trip":
            assert url.netloc=="www.trip.com" and url.path=="/hotels/"
            assert args=={"Allianceid":["11206805"],"SID":["334934839"],"trip_sub1":["chinavisit"]}
        elif provider=="agoda":
            assert url.netloc=="www.agoda.com" and url.path=="/partners/partnersearch.aspx"
            assert args=={"pcs":["1"],"cid":["1979579"]}
        else:
            assert url.netloc=="wa.me" and url.path=="/8613910049069" and args.get("text")
        other=next(b for b in now.links if b["data-hotel-provider"]==provider and b["data-hotel-placement"]!=a["data-hotel-placement"])
        assert a["href"]==other["href"]
        assert a["target"]=="_blank"
        if a["data-hotel-provider"]!="whatsapp": assert "sponsored" in a["rel"]
    assert html.index('id="hotel-booking"')<html.index('class="lede"')
    assert html.count('hotel-tracking.js?v=2')==1
    assert html.count('hotel-cta.css?v=1')==1
print("Verified EN/JA/KO: six tagged links per page, original targets and disclosure, above-intro CTA.")
