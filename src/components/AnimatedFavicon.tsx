"use client";

// ============================================================
// AnimatedFavicon — favicon animasi SIADIKK Ajar
// Opsi 1 "Kilau Elegan": bingkai pirus bernapas + kilau diagonal
// melintas setiap ~4 detik, logo mark buku-ceklist-pensil di
// atas kanvas gradien teal-navy rounded.
//
// Adaptasi hati-hati dari kode acuan:
//  - logoSrc default "/favicon-siadikk.png" (mark persegi 128px,
//    crop rapat agar tajam di ukuran tab 16–32px)
//  - fallback teks "SA" (SIADIKK Ajar) bila logo gagal dimuat
//  - selector ikon dipertajam ke rel="icon" persis agar tidak
//    menimpa <link rel="apple-touch-icon">
//  - toDataURL dibungkus try/catch (aman bila kanvas ternoda)
// ============================================================

import { useEffect } from "react";

interface AnimatedFaviconProps {
  logoSrc?: string;
}

export function AnimatedFavicon({ logoSrc = "/favicon-siadikk.png" }: AnimatedFaviconProps) {
  useEffect(() => {
    const size = 64;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let link = document.querySelector<HTMLLinkElement>("link[rel='icon']");
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }

    const logoImg = new Image();
    logoImg.crossOrigin = "anonymous";
    logoImg.src = logoSrc;

    let frame = 0;

    const drawRoundRect = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    };

    const render = () => {
      if (document.hidden) return;
      frame += 1;

      ctx.clearRect(0, 0, size, size);

      // 1. Latar rounded square (teal-navy pekat)
      const bgGrad = ctx.createLinearGradient(0, 0, size, size);
      bgGrad.addColorStop(0, "#0f2942");
      bgGrad.addColorStop(1, "#0b3b49");
      drawRoundRect(3, 3, 58, 58, 15);
      ctx.fillStyle = bgGrad;
      ctx.fill();

      // 2. Bingkai pirus dengan cahaya bernapas halus
      const borderAlpha = 0.6 + 0.4 * Math.sin(frame * 0.16);
      ctx.lineWidth = 3;
      ctx.strokeStyle = `rgba(45, 212, 191, ${borderAlpha})`;
      ctx.stroke();

      // 3. Logo sekolah statis & tajam di tengah
      if (logoImg.complete && logoImg.naturalWidth > 0) {
        ctx.drawImage(logoImg, 10, 10, 44, 44);
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.font = "900 20px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("SA", 32, 34);
      }

      // 4. Kilau diagonal elegan (shimmer setiap ~4 detik)
      const cycle = frame % 28;
      if (cycle < 10) {
        const p = cycle / 10;
        const xPos = -45 + p * 135;
        ctx.save();
        drawRoundRect(3, 3, 58, 58, 15);
        ctx.clip();

        const shine = ctx.createLinearGradient(xPos, 0, xPos + 24, size);
        shine.addColorStop(0, "rgba(255, 255, 255, 0)");
        shine.addColorStop(0.5, "rgba(204, 251, 241, 0.45)");
        shine.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = shine;
        ctx.fillRect(0, 0, size, size);
        ctx.restore();
      }

      try {
        link!.type = "image/png";
        link!.href = canvas.toDataURL("image/png");
      } catch {
        /* kanvas ternoda — biarkan favicon statis */
      }
    };

    logoImg.onload = render;
    render();
    const interval = setInterval(render, 140);

    return () => clearInterval(interval);
  }, [logoSrc]);

  return null;
}
