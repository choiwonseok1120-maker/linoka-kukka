# 온라인숍(BASE) 보관본

온라인 주문을 잠시 멈추면서 2026-12-02에 사이트에서 뺀 내용이에요.
다시 열 때는 Claude에게 "온라인숍 다시 넣어줘"라고 하면 아래 내용을 원래 자리에 그대로 되돌립니다.
(디자인용 CSS `.shop`, `.nav__shop` 은 site/css/style.css 에 그대로 남아 있어요.)

- 숍 주소: https://linoka.thebase.in/
- 넣을 자리 ①: 메뉴 안, Instagram/LINE 링크 묶음 바로 위
- 넣을 자리 ②: 「お供え花」(offering) 섹션 바로 다음, 「ギャラリー」(gallery) 섹션 바로 앞

## 일본어 (site/index.html)

### ① 메뉴 버튼

```html
  <a class="nav__shop" href="https://linoka.thebase.in/" target="_blank" rel="noopener">Online Shop（BASE）→</a>
```

### ② 온라인숍 띠 섹션

```html
<!-- オンラインショップ -->
<section class="shop reveal">
  <p class="eyebrow">Online Shop</p>
  <h2>LINOKAオリジナル商品</h2>
  <p>生花・アーティフィシャルフラワー・プリザーブドフラワー・洋ランを、ショップ「BASE」で販売中です。</p>
  <a href="https://linoka.thebase.in/" target="_blank" rel="noopener" class="btn">ショップを見る →</a>
</section>
```

## 한국어 (site/ko/index.html)

### ① 메뉴 버튼

```html
  <a class="nav__shop" href="https://linoka.thebase.in/" target="_blank" rel="noopener">온라인숍 (BASE) →</a>
```

### ② 온라인숍 띠 섹션

```html
<!-- 온라인숍 -->
<section class="shop reveal">
  <p class="eyebrow">Online Shop</p>
  <h2>LINOKA 오리지널 상품</h2>
  <p>생화·아티피셜 플라워·프리저브드 플라워·양란을 온라인숍 「BASE」에서 판매하고 있습니다.</p>
  <a href="https://linoka.thebase.in/" target="_blank" rel="noopener" class="btn">숍 둘러보기 →</a>
</section>
```

## 영어 (site/en/index.html)

### ① 메뉴 버튼

```html
  <a class="nav__shop" href="https://linoka.thebase.in/" target="_blank" rel="noopener">Online Shop (BASE) →</a>
```

### ② 온라인숍 띠 섹션

```html
<section class="shop reveal">
  <p class="eyebrow">Online Shop</p>
  <h2>LINOKA originals</h2>
  <p>Fresh, artificial and preserved flowers and orchids, available at our BASE online shop.</p>
  <a href="https://linoka.thebase.in/" target="_blank" rel="noopener" class="btn">Visit the shop →</a>
</section>
```
