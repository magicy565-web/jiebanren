"""Browser smoke test; launches temporary DB and local service; optional Playwright."""
import argparse, os, socket, subprocess, sys, tempfile, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from market.moderator import provision


def run(screenshot_dir):
    with tempfile.TemporaryDirectory() as temp:
        with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
        env={**os.environ,'JBR_DB':str(Path(temp)/'test.db'),'JBR_SECRET_KEY':'browser-test-only','JBR_AI_URL':'','JBR_AI_MODEL':'','JBR_HTTPS':'0'}
        provision(env['JBR_DB'],'reviewer@example.invalid','test-review-password')
        process=subprocess.Popen([sys.executable,'-m','market.app','--port',str(port)],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        url=f'http://127.0.0.1:{port}'
        try:
            for _ in range(60):
                try:urllib.request.urlopen(url+'/api/session',timeout=1).close();break
                except OSError:time.sleep(.1)
            else:raise RuntimeError('Local server unavailable')
            with sync_playwright() as p:
                executable=os.getenv('CHROMIUM_PATH') or ('/usr/bin/chromium' if Path('/usr/bin/chromium').exists() else None)
                browser=p.chromium.launch(executable_path=executable,headless=True,args=['--no-sandbox'])
                publisher=browser.new_context(viewport={'width':1440,'height':1000});a=publisher.new_page()
                buyer=browser.new_context(viewport={'width':1440,'height':1000});b=buyer.new_page();errors=[]
                for page in (a,b):
                    page.on('dialog',lambda d:d.accept());page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url);expect(page.get_by_text('0 个有效机会')).to_be_visible()
                def reg(page,role,email,name):
                    page.get_by_role('button',name='登录 / 注册').click();page.get_by_role('button',name='注册',exact=True).click();page.locator('[name=role]').select_option(role);page.locator('[name=name]').fill(name);page.locator('[name=email]').fill(email);page.locator('[name=password]').fill('Test-pass-2026!');page.get_by_role('button',name='创建账号').click();expect(page.locator('#workspace')).to_be_visible()
                reg(a,'publisher','publisher@example.invalid','测试供货方');reg(b,'operator','operator@example.invalid','测试经营者')
                a.locator('#workspace-publish').click();f=a.locator('form[data-form=publish]');f.locator('[name=kind]').select_option('supply')
                for k,v in dict(title='测试机会｜户外用品本地分销',industry='户外用品',country='阿联酋',city='迪拜',mode='小批量 / 一件代发',quantity='10 件',budget='100–500',delivery='待双方确认',summary='自动化测试专用数据，不是真实商业机会。',details='测试私密供货条款',contact='test-contact@example.invalid',evidence='自动化测试来源').items():f.locator(f'[name={k}]').fill(v)
                f.locator('[name=confirm]').check();f.get_by_role('button',name='保存草稿').click();expect(a.get_by_role('button',name='提交审核')).to_be_visible();a.get_by_role('button',name='提交审核').click();expect(a.locator('#workspace-body')).to_contain_text('待审核')
                reviewer=browser.new_context(viewport={'width':1440,'height':1000});c=reviewer.new_page();c.goto(url);c.get_by_role('button',name='登录 / 注册').click();c.locator('[name=email]').fill('reviewer@example.invalid');c.locator('[name=password]').fill('test-review-password');c.locator('form[data-form=auth] button[type=submit]').click();expect(c.locator('#workspace-body')).to_contain_text('测试机会');c.get_by_role('button',name='审阅资料').click();c.locator('[name=note]').fill('TEST 审核通过');c.get_by_role('button',name='保存审核决定').click();expect(c.locator('#workspace-body')).to_contain_text('暂无待处理记录')
                b.get_by_role('button',name='经营机会',exact=True).click();expect(b.get_by_text('1 个有效机会')).to_be_visible();expect(b.get_by_text('测试机会｜户外用品本地分销')).to_be_visible()
                if screenshot_dir:b.screenshot(path=str(screenshot_dir/'market-desktop.png'),full_page=True)
                b.locator('.opp button').click();expect(b.locator('#modal')).to_be_visible();expect(b.locator('#modal-body')).not_to_contain_text('测试私密供货条款');b.get_by_role('button',name='规则检查').click();expect(b.locator('#analysis-result')).to_contain_text('规则检查');b.get_by_role('button',name='解锁机会').click();expect(b.locator('#modal-body')).to_contain_text('测试私密供货条款');expect(b.locator('#account')).to_contain_text('15 Credits');b.locator('[name=message]').fill('测试合作申请，希望了解供货。');b.get_by_role('button',name='提交合作申请').click();expect(b.locator('#workspace-body')).to_contain_text('待处理')
                a.get_by_role('button',name='收到的申请').click();expect(a.locator('#workspace-body')).to_contain_text('测试合作申请');a.get_by_role('button',name='接受',exact=True).click();expect(a.locator('#workspace-body')).to_contain_text('已接受');b.reload();b.get_by_role('button',name='我的业务',exact=True).click();b.get_by_role('button',name='我的申请').click();expect(b.locator('#workspace-body')).to_contain_text('已接受')
                mobile=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,device_scale_factor=1,has_touch=True);m=mobile.new_page();m.goto(url);expect(m.locator('.opp')).to_be_visible();assert m.evaluate('document.documentElement.scrollWidth <= window.innerWidth'), 'Mobile horizontal overflow'
                if screenshot_dir:m.screenshot(path=str(screenshot_dir/'market-mobile.png'),full_page=True)
                assert not errors, errors;browser.close();print('PASS | Two isolated browser contexts: register, publish, browse, analyze, unlock, apply, accept, refresh persistence, mobile layout')
        finally:process.terminate();process.wait(timeout=10)
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--screenshots',type=Path);args=parser.parse_args();
    if args.screenshots:args.screenshots.mkdir(parents=True,exist_ok=True)
    run(args.screenshots)
