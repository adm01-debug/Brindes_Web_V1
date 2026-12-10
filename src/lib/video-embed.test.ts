import { describe, expect, it } from "vitest";
import { toEmbedUrl } from "./video-embed";

describe("toEmbedUrl", () => {
  it("reconhece YouTube em formatos variados", () => {
    expect(toEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toEqual({
      kind: "youtube",
      url: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
    });
    expect(toEmbedUrl("https://youtu.be/dQw4w9WgXcQ")).toEqual({
      kind: "youtube",
      url: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
    });
    expect(toEmbedUrl("https://www.youtube.com/shorts/dQw4w9WgXcQ")).toEqual({
      kind: "youtube",
      url: "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
    });
  });

  it("reconhece Vimeo", () => {
    expect(toEmbedUrl("https://vimeo.com/123456789")).toEqual({
      kind: "vimeo",
      url: "https://player.vimeo.com/video/123456789",
    });
  });

  it("recusa host arbitrário (evita iframe de origem não confiável)", () => {
    expect(toEmbedUrl("https://evil.example/watch?v=dQw4w9WgXcQ")).toBeNull();
  });

  it("recusa esquemas não http(s), como javascript:", () => {
    expect(toEmbedUrl("javascript:alert(1)")).toBeNull();
  });

  it("recusa URL malformada sem lançar", () => {
    expect(toEmbedUrl("não é uma url")).toBeNull();
  });
});
