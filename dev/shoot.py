import asyncio, sys, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        errs=[]
        async def shot(ctx, name, w, h, steps):
            pg = await ctx.new_page(); pg.on("pageerror", lambda e: errs.append(f"{name}: {e}")); pg.on("console", lambda m: errs.append(f"{name} console.{m.type}: {m.text}") if m.type in ("error",) else None)
            await pg.set_viewport_size({"width":w,"height":h}); await pg.goto("http://localhost:3000/"); await pg.wait_for_timeout(1800)
            await pg.screenshot(path=f"dev/screens/{name}-start.png")
            for i,(act,arg) in enumerate(steps):
                if act=="type": await pg.fill("#adr", arg); await pg.wait_for_timeout(700)
                if act=="click": await pg.click(arg); await pg.wait_for_timeout(arg2 if False else 600)
                if act=="wait": await pg.wait_for_timeout(arg)
                if act=="shot": await pg.screenshot(path=f"dev/screens/{name}-{arg}.png")
            await pg.close()
        ctx = await b.new_context(device_scale_factor=2)
        flow=[("type","77 dexter medford"),("shot","suggest"),("click",".s-sug button"),("wait",3600),("shot","home"),("click","[data-act=list]"),("wait",900),("shot","list"),("click","[data-act=side][data-k=in]"),("wait",900),("shot","inside"),("click",".hs"),("wait",500),("shot","dot"),("click","[data-act=home]"),("wait",700),("click","[data-act=goal][data-k=loan]"),("wait",700),("shot","loan"),("click",".st-x"),("wait",500),("click","[data-act=goal][data-k=sell]"),("wait",700),("shot","sell"),("click",".st-x"),("wait",500),("click","[data-act=goal][data-k=rent]"),("wait",700),("shot","rent"),("click",".st-x"),("wait",500),("click","[data-act=report]"),("wait",700),("shot","report"),("click",".st-x"),("wait",500),("click","[data-act=pros]"),("wait",700),("shot","pros")]
        await shot(ctx,"m",390,780,flow)
        await shot(ctx,"d",1440,900,[("type","180 franklin whitman"),("shot","suggest"),("click",".s-sug button"),("wait",3600),("shot","home"),("click","[data-act=list]"),("wait",900),("shot","list")])
        await shot(ctx,"n",390,780,[("type","5 main st somerville"),("click",".s-sug button"),("wait",3600),("shot","home"),("click","[data-act=goal][data-k=loan]"),("wait",700),("shot","loan"),("click",".st-x"),("wait",400),("click","[data-act=list]"),("wait",900),("shot","list")])
        await b.close()
        print("\n".join(errs) or "no page errors")
asyncio.run(main())
