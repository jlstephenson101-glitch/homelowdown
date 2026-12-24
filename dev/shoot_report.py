import asyncio
from playwright.async_api import async_playwright
COOKIE=open('/tmp/cookie.txt').read().strip().split('=',1)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = await b.new_context(device_scale_factor=2, viewport={"width":390,"height":800})
        await ctx.add_cookies([{"name":COOKIE[0],"value":COOKIE[1],"url":"http://localhost:3000"}])
        errs=[]
        pg = await ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("http://localhost:3000/?h=M_1~-71.1~42.4"); await pg.wait_for_timeout(3500)
        await pg.click("[data-act=report]"); await pg.wait_for_timeout(1200)
        await pg.screenshot(path="dev/screens/paid-report-1.png")
        await pg.evaluate("document.querySelector('#sheet').scrollTop=600"); await pg.wait_for_timeout(300)
        await pg.screenshot(path="dev/screens/paid-report-2.png")
        await pg.evaluate("document.querySelector('#sheet').scrollTop=1400"); await pg.wait_for_timeout(300)
        await pg.screenshot(path="dev/screens/paid-report-3.png")
        pg2 = await ctx.new_page(); pg2.on("pageerror", lambda e: errs.append("report: "+str(e)))
        await pg2.set_viewport_size({"width":900,"height":1200})
        await pg2.goto("http://localhost:3000/report.html?h=M_1~-71.1~42.4"); await pg2.wait_for_timeout(2500)
        await pg2.screenshot(path="dev/screens/print-report.png", full_page=True)
        await b.close(); print("\n".join(errs) or "no page errors")
asyncio.run(main())
