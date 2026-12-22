#!/usr/bin/env python3
"""Render canonical Obsidian Ghost v1.0 icons and OG cards across all Operon & Tuquet repos."""

from pathlib import Path
import shutil
import subprocess
import tempfile
from PIL import Image

BRAND_DIR = Path(__file__).resolve().parent
HOME = Path("/home/antigravity")
CHROME = "/usr/bin/google-chrome"

OPERON_TARGETS = [
    HOME / "operon-system/operon-store/apps/web/public",
    HOME / "operon-system/console/apps/landing/public",
    HOME / "operon-system/console/apps/workbench/public",
    HOME / "operon-system/console/apps/quiz/public",
    HOME / "operon-system/console/apps/account/public",
    HOME / "operon-system/storage/frontend-dist",
]

OG_SPECS = [
    {
        "dest": HOME / "operon-system/operon-store/apps/web/public/og-image.png",
        "eyebrow": "store.tuquet.com",
        "title_bold": "Operon",
        "title_light": "Store",
        "subtitle": "AI Subscriptions & Software Licenses — Automated 24/7 Delivery",
        "meta": "VIETQR · MOMO · INTERNAL WALLET",
    },
    {
        "dest": HOME / "operon-system/console/apps/landing/public/og-image.png",
        "eyebrow": "operon.tuquet.com",
        "title_bold": "Operon",
        "title_light": "Console",
        "subtitle": "Local-first Agent Harness for Multi-Workspace Browsers & MCP Workflows",
        "meta": "ISOLATED PROFILES · FAIL-CLOSED PROXIES · APPROVAL GATES",
    },
    {
        "dest": HOME / "operon-system/console/apps/quiz/public/og-image.png",
        "eyebrow": "quiz.tuquet.com",
        "title_bold": "Operon",
        "title_light": "Quiz",
        "subtitle": "Offline-first Practice Hub for Math, Vietnamese, Java & Custom Packs",
        "meta": "100% OFFLINE · CSV/JSON IMPORT · PWA READY",
    },
    {
        "dest": HOME / "operon-system/storage/frontend-dist/og-image.png",
        "eyebrow": "storage.tuquet.com",
        "title_bold": "Operon",
        "title_light": "Storage",
        "subtitle": "Encrypted Profile Sync & Multi-Workspace Cloud Asset Hosting",
        "meta": "CLOUDFLARE D1 · R2 OBJECT STORAGE · WEBDAV",
    },
    {
        "dest": HOME / "operon-system/console/apps/account/public/og-image.png",
        "eyebrow": "account.tuquet.com",
        "title_bold": "Operon",
        "title_light": "ID",
        "subtitle": "Unified Identity, Security & Workspace Center Across the Operon Ecosystem",
        "meta": "SINGLE ACCOUNT · PASSWORD RECOVERY · SCOPED REDIRECTS",
    },
]

GHOST_SVG = """<svg width="240" height="240" viewBox="0 0 400 400" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M200 14C294.993 14 372 91.007 372 186V342C372 366.301 352.301 386 328 386C296 386 296 351 264 351C232 351 232 386 200 386C168 386 168 351 136 351C104 351 104 386 72 386C47.699 386 28 366.301 28 342V186C28 91.007 105.007 14 200 14Z" fill="#fafafa"/>
  <rect x="112" y="154" width="56" height="64" rx="28" fill="#09090b"/>
  <rect x="232" y="154" width="56" height="64" rx="28" fill="#09090b"/>
</svg>"""


def chrome_shot(html: str, width: int, height: int, out_png: Path, transparent: bool = False) -> None:
    with tempfile.NamedTemporaryFile("w", suffix=".html", delete=False, encoding="utf-8") as f:
        f.write(html)
        html_path = Path(f.name)
    try:
        cmd = [
            CHROME,
            "--headless=new",
            "--no-sandbox",
            "--disable-gpu",
            "--hide-scrollbars",
            f"--window-size={width},{height}",
            f"--screenshot={out_png}",
        ]
        if transparent:
            cmd.append("--default-background-color=00000000")
        else:
            cmd.append("--default-background-color=ff09090b")
        cmd.append(f"file://{html_path}")
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    finally:
        html_path.unlink(missing_ok=True)


def render_svg_png(svg_path: Path, size: int, out_png: Path, transparent: bool = True) -> None:
    svg_text = svg_path.read_text(encoding="utf-8")
    bg = "transparent" if transparent else "#09090b"
    html = f"""<!doctype html><html><head><meta charset="utf-8"><style>
      *{{margin:0;padding:0;box-sizing:border-box}}
      html,body{{width:{size}px;height:{size}px;background:{bg};overflow:hidden;display:flex;align-items:center;justify-content:center}}
      svg{{width:{size}px;height:{size}px;display:block}}
    </style></head><body>{svg_text}</body></html>"""
    chrome_shot(html, size, size, out_png, transparent=transparent)


def render_og_card(spec: dict) -> None:
    html = f"""<!doctype html><html><head><meta charset="utf-8"><style>
      *{{margin:0;padding:0;box-sizing:border-box}}
      html,body{{
        width:1200px;height:630px;overflow:hidden;background:#09090b;color:#fafafa;
        font-family:-apple-system,BlinkMacSystemFont,'Inter','Segoe UI',Roboto,'Noto Sans',sans-serif;
      }}
      .canvas{{
        position:relative;width:1200px;height:630px;padding:72px 84px;
        display:flex;flex-direction:column;justify-content:space-between;
        background-image:
          radial-gradient(circle at 82% 46%, rgba(250,250,250,0.08), transparent 42%),
          linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px),
          linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px);
        background-size:100% 100%, 48px 48px, 48px 48px;
      }}
      .top{{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:24px}}
      .eyebrow{{font-family:'JetBrains Mono','DejaVu Sans Mono',monospace;font-size:20px;letter-spacing:0.04em;color:#a1a1aa}}
      .ver{{font-family:'JetBrains Mono','DejaVu Sans Mono',monospace;font-size:16px;letter-spacing:0.12em;color:#71717a;text-transform:uppercase}}
      .mid{{display:flex;align-items:center;justify-content:space-between;gap:48px}}
      .copy{{max-width:700px}}
      h1{{font-size:84px;line-height:1.02;letter-spacing:-0.04em;margin-bottom:24px}}
      h1 .bold{{font-weight:700;color:#fafafa}}
      h1 .light{{font-weight:300;color:#a1a1aa}}
      .sub{{font-size:28px;line-height:1.38;color:#a1a1aa;font-weight:400}}
      .badge-wrap{{
        width:280px;height:280px;border-radius:64px;background:#111114;
        border:1px solid rgba(255,255,255,0.14);display:flex;align-items:center;justify-content:center;
        box-shadow:0 32px 80px rgba(0,0,0,0.6);flex-shrink:0;
      }}
      .badge-wrap svg{{width:168px;height:168px}}
      .bot{{display:flex;align-items:center;justify-content:space-between;border-top:1px solid rgba(255,255,255,0.1);padding-top:24px}}
      .meta{{font-family:'JetBrains Mono','DejaVu Sans Mono',monospace;font-size:16px;letter-spacing:0.1em;color:#71717a}}
      .eco{{font-size:16px;color:#52525b;letter-spacing:0.04em}}
    </style></head><body>
      <div class="canvas">
        <div class="top">
          <div class="eyebrow">{spec["eyebrow"]}</div>
          <div class="ver">OPERON ECOSYSTEM · MONOCHROME</div>
        </div>
        <div class="mid">
          <div class="copy">
            <h1><span class="bold">{spec["title_bold"]}</span> <span class="light">{spec["title_light"]}</span></h1>
            <p class="sub">{spec["subtitle"]}</p>
          </div>
          <div class="badge-wrap">{GHOST_SVG}</div>
        </div>
        <div class="bot">
          <div class="meta">{spec["meta"]}</div>
          <div class="eco">tuquet.com</div>
        </div>
      </div>
    </body></html>"""
    spec["dest"].parent.mkdir(parents=True, exist_ok=True)
    chrome_shot(html, 1200, 630, spec["dest"], transparent=False)


def build_ico(src_png: Path, out_ico: Path) -> None:
    img = Image.open(src_png).convert("RGBA")
    img.save(out_ico, format="ICO", sizes=[(16, 16), (32, 32), (48, 48)])


def main() -> None:
    with tempfile.TemporaryDirectory() as tmp:
        t = Path(tmp)
        op_512 = t / "op-512.png"
        op_192 = t / "op-192.png"
        op_32 = t / "op-32.png"
        op_apple = t / "op-apple.png"
        op_mask_512 = t / "op-mask-512.png"
        op_mask_192 = t / "op-mask-192.png"
        op_ico = t / "op.ico"

        render_svg_png(BRAND_DIR / "operon-icon-squircle.svg", 512, op_512, transparent=True)
        Image.open(op_512).resize((192, 192), Image.Resampling.LANCZOS).save(op_192)
        Image.open(op_512).resize((32, 32), Image.Resampling.LANCZOS).save(op_32)
        build_ico(op_512, op_ico)

        render_svg_png(BRAND_DIR / "operon-icon-apple.svg", 180, op_apple, transparent=False)
        render_svg_png(BRAND_DIR / "operon-icon-maskable.svg", 512, op_mask_512, transparent=False)
        Image.open(op_mask_512).resize((192, 192), Image.Resampling.LANCZOS).save(op_mask_192)

        for target in OPERON_TARGETS:
            target.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(BRAND_DIR / "operon-favicon.svg", target / "favicon.svg")
            shutil.copyfile(op_ico, target / "favicon.ico")
            shutil.copyfile(op_32, target / "favicon-32x32.png")
            shutil.copyfile(op_apple, target / "apple-touch-icon.png")
            shutil.copyfile(op_192, target / "pwa-192x192.png")
            shutil.copyfile(op_512, target / "pwa-512x512.png")
            shutil.copyfile(op_mask_192, target / "pwa-maskable-192x192.png")
            shutil.copyfile(op_mask_512, target / "pwa-maskable-512x512.png")
            print("Synced icons ->", target)

        # Next.js storefront starter
        sf_app = HOME / "operon-system/operon-store/apps/storefront/src/app/icon.svg"
        sf_ico = HOME / "operon-system/operon-store/apps/storefront/public/favicon.ico"
        shutil.copyfile(BRAND_DIR / "operon-favicon.svg", sf_app)
        sf_ico.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(op_ico, sf_ico)

        # Storage logos
        storage_logos = HOME / "operon-system/storage/frontend-dist/logos"
        storage_logos.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(BRAND_DIR / "operon-favicon.svg", storage_logos / "logo.svg")
        shutil.copyfile(BRAND_DIR / "operon-icon-squircle.svg", storage_logos / "logo-dark.svg")

        # Personal tuquet.com (KEEP TN monogram!)
        tq_pub = HOME / "tuquet/tuquet.com/public"
        if tq_pub.exists():
            tn_512 = t / "tn-512.png"
            tn_apple = t / "tn-apple.png"
            tn_32 = t / "tn-32.png"
            tn_192 = t / "tn-192.png"
            tn_ico = t / "tn.ico"
            render_svg_png(BRAND_DIR / "tuquet-tn-squircle.svg", 512, tn_512, transparent=True)
            Image.open(tn_512).resize((192, 192), Image.Resampling.LANCZOS).save(tn_192)
            Image.open(tn_512).resize((32, 32), Image.Resampling.LANCZOS).save(tn_32)
            build_ico(tn_512, tn_ico)
            render_svg_png(BRAND_DIR / "tuquet-tn-apple.svg", 180, tn_apple, transparent=False)

            shutil.copyfile(tn_ico, tq_pub / "favicon.ico")
            shutil.copyfile(tn_32, tq_pub / "favicon-32x32.png")
            shutil.copyfile(tn_apple, tq_pub / "apple-touch-icon.png")
            shutil.copyfile(tn_192, tq_pub / "pwa-192x192.png")
            shutil.copyfile(tn_512, tq_pub / "pwa-512x512.png")

            fav_dir = tq_pub / "favicons"
            fav_dir.mkdir(parents=True, exist_ok=True)
            for sub in ("operon", "console", "admin", "store", "quiz", "storage", "account"):
                shutil.copyfile(BRAND_DIR / "operon-favicon.svg", fav_dir / f"{sub}.tuquet.com.svg")
            print("Synced TN personal icons + ecosystem favicons ->", tq_pub)

        # Render 5 bespoke monochrome OG cards
        for spec in OG_SPECS:
            render_og_card(spec)
            print("Rendered OG card ->", spec["dest"])

        # Copy 128px PNG logo mark for store emails
        logo_mark = HOME / "operon-system/operon-store/apps/web/public/logo-mark.png"
        Image.open(op_512).resize((128, 128), Image.Resampling.LANCZOS).save(logo_mark)
        print("ALL_BRAND_ASSETS_GENERATED")


if __name__ == "__main__":
    main()
