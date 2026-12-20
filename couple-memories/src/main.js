import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const pageParams = new URLSearchParams(window.location.search);
const reviewMode = pageParams.get("review") === "1";
if (reviewMode) document.documentElement.classList.add("review-mode");

const photos = [
  { id: "2025-12-1183_livephoto", month: "2025.12", width: 480, height: 640, alt: "两个人在室内靠近镜头自拍", caption: "十二月 · 靠近镜头" },
  { id: "2026-03-2016e02be19d36b9ca4e54650038ea34", month: "2026.03", width: 480, height: 360, alt: "夜晚木廊下的双人合照", caption: "三月 · 夜晚的木廊" },
  { id: "2026-03-2918c8f4e2a3c3aab26dd0b97bda0cd8", month: "2026.03", width: 480, height: 640, alt: "草地和树木前的双人合照", caption: "三月 · 草地与树" },
  { id: "2026-03-IMG_1731", month: "2026.03", width: 480, height: 640, alt: "两个人一起看向镜头的近距离自拍", caption: "三月 · 一起看镜头" },
  { id: "2026-03-IMG_5808", month: "2026.03", width: 480, height: 640, alt: "电梯镜面里的双人全身照", caption: "三月 · 镜面里" },
  { id: "2026-03-livePhoto_1772978413", month: "2026.03", width: 480, height: 640, alt: "穿蓝色衣服的双人近景合照", caption: "三月 · 蓝色的一天" },
  { id: "2026-04-40232_livephoto", month: "2026.04", width: 480, height: 640, alt: "户外座位上的双人半身合照", caption: "四月 · 坐在一起" },
  { id: "2026-04-8d3db4ef2a1a6e6b317b5215e0ba4d5a", month: "2026.04", width: 480, height: 640, alt: "室内俯拍视角的双人自拍", caption: "四月 · 俯拍一张" },
  { id: "2026-04-DSCF7676", month: "2026.04", width: 480, height: 720, alt: "相机镜面里的双人合照", caption: "四月 · 相机里也有我们" },
  { id: "2026-04-IMG_1672", month: "2026.04", width: 480, height: 640, alt: "户外阳光下的双人俯拍合照", caption: "四月 · 阳光正好" },
  { id: "2026-05-IMG_7315", month: "2026.05", width: 480, height: 640, alt: "眼镜后面的一张近距离双人合照", caption: "五月 · 一个很近的特写" },
  { id: "2026-06-IMG_1493", month: "2026.06", width: 480, height: 388, alt: "手持毕业纪念相框的照片", caption: "六月 · 收藏这一页" },
  { id: "2026-06-IMG_8453", month: "2026.06", width: 480, height: 320, alt: "穿毕业服在建筑前抱着玩偶的双人合照", caption: "六月 · 毕业这天" },
  { id: "2026-06-IMG_8550", month: "2026.06", width: 480, height: 320, alt: "校园石碑前的毕业双人合照", caption: "六月 · 校园里的合照" },
  { id: "2026-06-IMG_9940", month: "2026.06", width: 480, height: 640, alt: "手里拿着毕业拍立得照片", caption: "六月 · 手心里的照片" },
  { id: "2026-09-FullSizeRender", month: "2026.09", width: 480, height: 361, alt: "阳光下挽着手臂的双人合照", caption: "九月 · 阳光和手臂" },
  { id: "2026-09-IMG_8626", month: "2026.09", width: 480, height: 361, alt: "贴近镜头眯眼微笑的双人自拍", caption: "九月 · 眯着眼睛笑" },
  { id: "2026-09-IMG_8656", month: "2026.09", width: 480, height: 361, alt: "树影下手持手机的双人合照", caption: "九月 · 树影下" },
  { id: "2026-09-IMG_8692", month: "2026.09", width: 480, height: 361, alt: "两个人对镜头做夸张表情", caption: "九月 · 不必每张都正经" },
  { id: "2026-09-IMG_8785", month: "2026.09", width: 480, height: 361, alt: "两个人靠近镜头的眼睛特写", caption: "九月 · 眼睛的特写" },
  { id: "2026-09-IMG_8885", month: "2026.09", width: 480, height: 640, alt: "树下拿着饮品的单人照", caption: "九月 · 树下的饮品" },
  { id: "2026-10-IMG_1684", month: "2026.10", width: 480, height: 640, alt: "树林光影里的单人照", caption: "十月 · 林间光影" },
  { id: "2026-10-IMG_1685", month: "2026.10", width: 480, height: 640, alt: "林间小路旁的单人侧身照", caption: "十月 · 小路旁" },
  { id: "2026-10-IMG_1698", month: "2026.10", width: 480, height: 640, alt: "树林里的双人合照", caption: "十月 · 一起走进树林" },
  { id: "2026-10-IMG_1701", month: "2026.10", width: 480, height: 640, alt: "树林里的近距离双人自拍", caption: "十月 · 站得很近" },
  { id: "2026-10-IMG_1704", month: "2026.10", width: 480, height: 640, alt: "树干前坐着的单人照", caption: "十月 · 树干前" },
  { id: "2026-10-IMG_1724", month: "2026.10", width: 480, height: 640, alt: "绿色植物间的单人照", caption: "十月 · 绿色里" },
  { id: "2026-10-IMG_9144", month: "2026.10", width: 480, height: 640, alt: "室内抱着猫的双人近景", caption: "十月 · 还有一只猫" },
];

const chapters = [
  {
    marker: "12",
    date: "2025 · 12",
    tag: "第一颗心动",
    title: "嗨，镜头里多了一个你",
    note: "十二月的快乐很简单：靠近一点，再靠近一点。",
    layout: "close",
    tone: "light",
    photoIds: ["2025-12-1183_livephoto"],
  },
  {
    marker: "03",
    date: "2026 · 03",
    tag: "春日出逃",
    title: "和你去吹春天的风",
    note: "公园、草地和电梯镜面，背景一直换，身边的人没有换。",
    layout: "wander",
    tone: "light",
    photoIds: ["2026-03-2016e02be19d36b9ca4e54650038ea34", "2026-03-IMG_5808", "2026-03-IMG_1731"],
  },
  {
    marker: "04",
    date: "2026 · 04",
    tag: "周末存档",
    title: "普通周末，也要拍得超可爱",
    note: "阳光刚好，座位刚好，你也刚好在我旁边。",
    layout: "scatter",
    tone: "light",
    photoIds: ["2026-04-DSCF7676", "2026-04-IMG_1672", "2026-04-40232_livephoto", "2026-04-8d3db4ef2a1a6e6b317b5215e0ba4d5a"],
  },
  {
    marker: "05",
    date: "2026 · 05",
    tag: "距离归零",
    title: "再靠近一点，就装不下啦",
    note: "照片只装得下半张脸，却刚好装得下那天的开心。",
    layout: "close",
    tone: "light",
    photoIds: ["2026-05-IMG_7315"],
  },
  {
    marker: "06",
    date: "2026 · 06",
    tag: "毕业快乐",
    title: "毕业啦！青春继续加载中",
    note: "学士服、玩偶和拍立得都到齐了，当然还要有我们。",
    layout: "wide",
    tone: "dark",
    photoIds: ["2026-06-IMG_8453", "2026-06-IMG_9940", "2026-06-IMG_8550"],
  },
  {
    marker: "09",
    date: "2026 · 09",
    tag: "夏日显影",
    title: "阳光很亮，我们笑得更亮",
    note: "眯眼、鬼脸、贴近镜头——喜欢就是不用每张都正经。",
    layout: "scatter",
    tone: "light",
    photoIds: ["2026-09-FullSizeRender", "2026-09-IMG_8626", "2026-09-IMG_8692", "2026-09-IMG_8885"],
  },
  {
    marker: "10",
    date: "2026 · 10",
    tag: "秋日慢放",
    title: "钻进树影里，慢慢喜欢你",
    note: "小路、绿色和一只猫，把秋天过成我们喜欢的慢镜头。",
    layout: "wander",
    tone: "light",
    photoIds: ["2026-10-IMG_1698", "2026-10-IMG_1704", "2026-10-IMG_9144"],
  },
];

const photoById = new Map(photos.map((photo, index) => [photo.id, { ...photo, index }]));
const chaptersRoot = document.querySelector("#chapters");
const albumGrid = document.querySelector("#album-grid");
const storyNav = document.querySelector(".story-nav");

function photoUrl(photo, size = 1600) {
  return `${import.meta.env.BASE_URL}photos/${photo.id}-${size}.webp`;
}

function createPhotoButton(photo, context = "story") {
  const record = photoById.get(photo.id) ?? photo;
  const button = document.createElement("button");
  const image = document.createElement("img");

  button.type = "button";
  button.className = `photo-button photo-button--${record.width > record.height ? "landscape" : "portrait"}`;
  button.dataset.photoIndex = String(record.index);
  button.dataset.month = record.month;
  button.setAttribute("aria-label", `放大查看：${record.alt}`);

  image.src = photoUrl(record, context === "album" ? 480 : 960);
  image.srcset = `${photoUrl(record, 480)} 480w, ${photoUrl(record, 960)} 960w, ${photoUrl(record, 1600)} 1600w`;
  image.sizes = context === "album" ? "(max-width: 640px) 50vw, 25vw" : "(max-width: 640px) 86vw, 62vw";
  image.width = record.width;
  image.height = record.height;
  image.alt = record.alt;
  image.loading = context === "story" ? "eager" : "lazy";
  image.decoding = "async";

  button.append(image);
  return button;
}

chapters.forEach((chapter, chapterIndex) => {
  const article = document.createElement("article");
  const inner = document.createElement("div");
  const header = document.createElement("header");
  const headingBlock = document.createElement("div");
  const date = document.createElement("p");
  const title = document.createElement("h2");
  const note = document.createElement("p");
  const tag = document.createElement("span");
  const gallery = document.createElement("div");
  const marker = document.createElement("span");

  article.className = `chapter chapter--${chapter.layout} ${chapter.tone === "dark" ? "chapter--dark" : ""}`;
  article.id = `chapter-${chapter.marker}`;
  article.dataset.chapter = String(chapterIndex + 1);
  inner.className = "chapter-inner";
  header.className = "chapter-header reveal-section";
  date.className = "chapter-date";
  date.textContent = chapter.date;
  title.textContent = chapter.title;
  title.id = `chapter-title-${chapter.marker}`;
  note.className = "chapter-note";
  note.textContent = chapter.note;
  tag.className = "chapter-tag";
  tag.textContent = chapter.tag;
  gallery.className = "chapter-photos";
  marker.className = "chapter-marker";
  marker.textContent = chapter.marker;
  marker.setAttribute("aria-hidden", "true");

  headingBlock.append(date, tag, title);
  header.append(headingBlock, note);
  chapter.photoIds.forEach((photoId) => gallery.append(createPhotoButton(photoById.get(photoId))));
  inner.append(header, gallery);
  article.append(marker, inner);
  article.setAttribute("aria-labelledby", title.id);
  chaptersRoot.append(article);
});

chapters.forEach((chapter, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = chapter.marker;
  button.dataset.target = `chapter-${chapter.marker}`;
  button.setAttribute("aria-label", `跳到 ${chapter.date.replace(" · ", " 年 ")} 月`);
  if (index === 0) button.setAttribute("aria-current", "true");
  storyNav.append(button);
});

photos.forEach((photo) => albumGrid.append(createPhotoButton(photoById.get(photo.id), "album")));

const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)");
const heroButton = document.querySelector(".hero-cta");
const story = document.querySelector("#story");
const backToTop = document.querySelector(".back-to-top");

storyNav.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-target]");
  if (!button) return;
  document.querySelector(`#${button.dataset.target}`)?.scrollIntoView({
    block: "start",
    behavior: prefersReduced.matches ? "auto" : "smooth",
  });
});

const storyVisibilityObserver = new IntersectionObserver(
  ([entry]) => storyNav.classList.toggle("is-visible", entry.isIntersecting),
  { threshold: 0.01 },
);
storyVisibilityObserver.observe(story);

const chapterObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const marker = entry.target.id.replace("chapter-", "");
      storyNav.querySelectorAll("button").forEach((button) => {
        if (button.dataset.target === entry.target.id) button.setAttribute("aria-current", "true");
        else button.removeAttribute("aria-current");
      });
      storyNav.setAttribute("aria-label", `月份导航，当前 ${marker} 月`);
    });
  },
  { rootMargin: "-40% 0px -48% 0px", threshold: 0 },
);
document.querySelectorAll(".chapter").forEach((chapter) => chapterObserver.observe(chapter));

heroButton.addEventListener("click", () => {
  document.documentElement.classList.add("story-started");

  if (prefersReduced.matches) {
    story.scrollIntoView({ block: "start", behavior: "auto" });
    return;
  }

  const burst = document.createElement("span");
  burst.className = "heart-burst";
  burst.setAttribute("aria-hidden", "true");
  for (let index = 0; index < 9; index += 1) {
    const heart = document.createElement("span");
    heart.className = "heart-particle";
    heart.style.setProperty("--heart-angle", `${index * 40}deg`);
    heart.style.setProperty("--heart-distance", `${58 + (index % 3) * 15}px`);
    heart.style.setProperty("--heart-delay", `${index * 12}ms`);
    burst.append(heart);
  }
  heroButton.append(burst);
  window.setTimeout(() => burst.remove(), 900);

  gsap.timeline()
    .to(heroButton, { scale: 0.94, rotate: -1.5, duration: 0.08 })
    .to(heroButton, { scale: 1, rotate: 0, duration: 0.32, ease: "back.out(2.8)" })
    .call(() => story.scrollIntoView({ block: "start", behavior: "smooth" }), [], "<0.04");
});

backToTop.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: prefersReduced.matches ? "auto" : "smooth" });
});

const motion = gsap.matchMedia();

if (!reviewMode) motion.add("(prefers-reduced-motion: no-preference)", () => {
  const heroTimeline = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: ".hero-shell",
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      invalidateOnRefresh: true,
    },
  });

  heroTimeline
    .to(".hero-media img", { scale: 1.18, rotate: 0.6 }, 0)
    .to(".hero-emoji:nth-child(odd)", { xPercent: -90, yPercent: -55, rotate: -42 }, 0)
    .to(".hero-emoji:nth-child(even)", { xPercent: 90, yPercent: 65, rotate: 46 }, 0)
    .to(".hero-copy", { yPercent: -22, rotate: -1.5, opacity: 0 }, 0.32)
    .to(".hero-year", { opacity: 0.22, x: 24 }, 0.38)
    .to(".hero-path span", { scaleY: 1 }, 0.22)
    ;

  gsap.to(".trail-progress", {
    scaleY: 1,
    ease: "none",
    scrollTrigger: {
      trigger: ".story",
      start: "top 70%",
      end: "bottom 80%",
      scrub: true,
    },
  });

  gsap.utils.toArray(".reveal-section").forEach((section, sectionIndex) => {
    const children = section.children;
    gsap.from(children, {
      y: 36,
      rotate: sectionIndex % 2 ? 1.2 : -1.2,
      opacity: 0,
      stagger: 0.07,
      duration: 0.74,
      ease: "back.out(1.35)",
      scrollTrigger: { trigger: section, start: "top 82%", once: true },
    });
  });

  gsap.utils.toArray(".chapter-photos .photo-button").forEach((button, index) => {
    const image = button.querySelector("img");
    const timeline = gsap.timeline({
      scrollTrigger: { trigger: button, start: "top 88%", once: true },
    });

    const landingRotation = index % 2 ? -1.6 : 1.8;
    timeline
      .fromTo(
        button,
        { y: 90, rotate: landingRotation + (index % 2 ? -7 : 7), scale: 0.92 },
        { y: 0, rotate: landingRotation, scale: 1, duration: 0.78, ease: "back.out(1.5)" },
      )
      .fromTo(image, { scale: 1.1 }, { scale: 1, duration: 0.9, ease: "power3.out" }, 0);
  });

  gsap.utils.toArray(".chapter-marker").forEach((marker) => {
    gsap.from(marker, {
      scale: 0.72,
      rotate: -12,
      opacity: 0,
      duration: 0.46,
      ease: "back.out(2.4)",
      scrollTrigger: { trigger: marker.closest(".chapter"), start: "top 68%", once: true },
    });
  });

  gsap.utils.toArray(".album-grid .photo-button").forEach((button, index) => {
    gsap.from(button, {
      y: 46,
      rotate: index % 2 ? -3 : 3,
      duration: 0.58,
      ease: "back.out(1.25)",
      scrollTrigger: { trigger: button, start: "top 92%", once: true },
    });
  });

  return () => {
    heroTimeline.kill();
  };
});

const lightbox = document.querySelector(".lightbox");
const lightboxImage = lightbox.querySelector(".lightbox-image");
const lightboxText = lightbox.querySelector(".lightbox-text");
const lightboxCount = lightbox.querySelector(".lightbox-count");
const closeButton = lightbox.querySelector(".lightbox-close");
const prevButton = lightbox.querySelector(".lightbox-nav--prev");
const nextButton = lightbox.querySelector(".lightbox-nav--next");
let currentPhotoIndex = 0;
let lastFocused = null;
let savedScrollY = 0;
let swipeStartX = null;

function renderLightbox(direction = 0) {
  const photo = photos[currentPhotoIndex];
  const update = () => {
    lightboxImage.src = photoUrl(photo, 1600);
    lightboxImage.alt = photo.alt;
    lightboxText.textContent = photo.caption;
    lightboxCount.textContent = `${String(currentPhotoIndex + 1).padStart(2, "0")} / ${photos.length}`;
  };

  if (prefersReduced.matches || !lightbox.open || direction === 0) {
    update();
    return;
  }

  gsap.timeline()
    .to(lightboxImage, { x: direction > 0 ? -34 : 34, rotate: direction > 0 ? -2 : 2, opacity: 0, duration: 0.16, ease: "power2.in" })
    .call(update)
    .set(lightboxImage, { x: direction > 0 ? 34 : -34, rotate: direction > 0 ? 2 : -2 })
    .to(lightboxImage, { x: 0, rotate: 0, opacity: 1, duration: 0.3, ease: "back.out(1.4)" });
}

function openLightbox(index, trigger) {
  const sourceImage = trigger.querySelector("img");
  const sourceRect = sourceImage?.getBoundingClientRect();
  currentPhotoIndex = index;
  lastFocused = trigger;
  savedScrollY = window.scrollY;
  renderLightbox();
  lightbox.showModal();
  document.body.classList.add("lightbox-open");
  closeButton.focus();

  if (!prefersReduced.matches) {
    gsap.fromTo(".lightbox-backdrop", { opacity: 0 }, { opacity: 1, duration: 0.28, ease: "power2.out" });
    gsap.fromTo(".lightbox-figure", { opacity: 0 }, { opacity: 1, duration: 0.24, ease: "power2.out" });

    const animateFromSource = () => {
      if (!sourceRect || !lightbox.open) return;
      const targetRect = lightboxImage.getBoundingClientRect();
      const x = sourceRect.left + sourceRect.width / 2 - (targetRect.left + targetRect.width / 2);
      const y = sourceRect.top + sourceRect.height / 2 - (targetRect.top + targetRect.height / 2);
      const scale = Math.max(0.12, Math.min(1, sourceRect.width / Math.max(targetRect.width, 1)));
      gsap.fromTo(
        lightboxImage,
        { x, y, scale, opacity: 0.72, transformOrigin: "center center" },
        { x: 0, y: 0, scale: 1, opacity: 1, duration: 0.42, ease: "power3.out", clearProps: "transform" },
      );
    };

    const decoded = lightboxImage.decode?.();
    if (decoded) decoded.catch(() => {}).finally(() => requestAnimationFrame(animateFromSource));
    else requestAnimationFrame(animateFromSource);
  }
}

function closeLightbox() {
  if (!lightbox.open) return;

  const finish = () => {
    gsap.set(lightboxImage, { clearProps: "transform,opacity" });
    gsap.set(".lightbox-figure", { clearProps: "opacity" });
    lightbox.close();
    document.body.classList.remove("lightbox-open");
    window.scrollTo({ top: savedScrollY, behavior: "auto" });
    lastFocused?.focus({ preventScroll: true });
  };

  if (prefersReduced.matches) {
    finish();
  } else {
    const targetImage = lastFocused?.querySelector("img");
    const targetRect = targetImage?.getBoundingClientRect();
    const startRect = lightboxImage.getBoundingClientRect();
    gsap.to(".lightbox-backdrop", { opacity: 0, duration: 0.26, ease: "power2.in" });

    if (targetRect && startRect.width > 0) {
      const x = targetRect.left + targetRect.width / 2 - (startRect.left + startRect.width / 2);
      const y = targetRect.top + targetRect.height / 2 - (startRect.top + startRect.height / 2);
      const scale = Math.max(0.12, Math.min(1, targetRect.width / startRect.width));
      gsap.to(lightboxImage, { x, y, scale, opacity: 0.18, duration: 0.34, ease: "power3.in", onComplete: finish });
      gsap.to(".lightbox-figure", { opacity: 0.72, duration: 0.24, ease: "power2.in" });
    } else {
      gsap.to(".lightbox-figure", { opacity: 0, duration: 0.2, ease: "power2.in", onComplete: finish });
    }
  }
}

function stepPhoto(delta) {
  currentPhotoIndex = (currentPhotoIndex + delta + photos.length) % photos.length;
  renderLightbox(delta);
}

document.addEventListener("click", (event) => {
  const trigger = event.target.closest("[data-photo-index]");
  if (!trigger) return;
  openLightbox(Number(trigger.dataset.photoIndex), trigger);
});

closeButton.addEventListener("click", closeLightbox);
lightbox.querySelector("[data-close-lightbox]").addEventListener("click", closeLightbox);
prevButton.addEventListener("click", () => stepPhoto(-1));
nextButton.addEventListener("click", () => stepPhoto(1));

lightbox.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeLightbox();
});

lightbox.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft") stepPhoto(-1);
  if (event.key === "ArrowRight") stepPhoto(1);
});

lightbox.addEventListener("pointerdown", (event) => {
  swipeStartX = event.clientX;
});

lightbox.addEventListener("pointerup", (event) => {
  if (swipeStartX === null) return;
  const distance = event.clientX - swipeStartX;
  swipeStartX = null;
  if (Math.abs(distance) < 48) return;
  stepPhoto(distance < 0 ? 1 : -1);
});

window.addEventListener("load", () => {
  ScrollTrigger.refresh();
  const requestedState = new URLSearchParams(window.location.search).get("state");
  if (requestedState === "lightbox") {
    const firstButton = document.querySelector("[data-photo-index]");
    openLightbox(0, firstButton);
  }
});
