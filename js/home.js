/* Home page: renders the data-driven sections and starts the carousels. */
(function () {
  'use strict';
  var TWL = window.TWL;

  function swiperBreakpoints(desktop, mobile) {
    return {
      320: { slidesPerView: mobile, spaceBetween: 20 },
      576: { slidesPerView: 2 },
      768: { slidesPerView: 3 },
      992: { slidesPerView: desktop }
    };
  }

  function renderCollections() {
    var host = TWL.qs('[data-render="home-collections"]');
    var overrides = TWL.site.home.gifts.imageOverrides || {};
    host.innerHTML = TWL.site.home.gifts.collections.map(TWL.getCollection).filter(Boolean).map(function (c) {
      var url = TWL.collectionUrl(c.handle);
      // the theme editor lets a card use its own picture instead of the collection image
      c = Object.assign({}, c, { image: overrides[c.handle] || c.image });
      return '<div class="swiper-slide"><div class="collection-card-3">' +
        '<div class="collection-card__image overflow-hidden position-relative image-content__image-container">' +
          '<a class="hv-image banner-theme photo-wrapper image-content__image-wrapper auto" href="' + url + '" style="padding-top:100.0%;">' +
            (c.image ? TWL.imgTag(c.image, c.title, 'scale-in', 'data-aspectratio="1.0"') : '') +
          '</a>' +
          '<div class="position-static collection-card__meta w-100 d-flex flex-column h-100 justify-content-center pt-3 underimage text-center">' +
            '<h3 class="mb-0 title-collection h6"><a href="' + url + '">' + TWL.esc(c.title) + '</a></h3>' +
          '</div>' +
        '</div></div></div>';
    }).join('');

    TWL.slider('.swipercol-template--19461238521994__featured_collections_3_4CbE6i', {
      slidesPerView: 'auto', spaceBetween: 30, grabCursor: true, watchSlidesProgress: true,
      keyboard: { enabled: true }, a11y: true,
      breakpoints: swiperBreakpoints(5, 1.6)
    });
  }

  function renderTrendy() {
    var host = TWL.qs('[data-render="home-trendy"]');
    host.innerHTML = TWL.collectionProducts(TWL.site.home.trendyCollection).filter(function (p) { return !p.hidden; }).map(function (p) {
      return '<div class="productlist-item swiper-slide"><div>' + TWL.productCard(p) + '</div></div>';
    }).join('');

    var root = '.swipercol-template--19461238521994__product_list_swiper_8yhDGG';
    TWL.slider(root, {
      slidesPerView: 'auto', spaceBetween: 30, grabCursor: true, watchSlidesProgress: true,
      keyboard: { enabled: true }, a11y: true,
      breakpoints: swiperBreakpoints(4, 1.38)
    });
  }

  function renderEngraving() {
    var host = TWL.qs('[data-render="home-engraving"]');
    var slides = TWL.site.home.engraving.items.map(function (it) {
      var url = TWL.waUrl(it.message);
      return '<div class="swiper-slide">' +
        '<figure class="m-0 banner-theme hv-image-saturate banner-theme-bottom banner-theme-center text-center" style="--g-font-color-subtop: #ffffff;--g-color-heading : #ffffff;--color-body-text : #ffffff;--color-body-text-rgb: 255, 255, 255 ; --g-figcaption-des: #ffffff;--g-figcaption-op: 0;">' +
          '<div class="img-grid-banner image-content__image-container overflow-hidden">' +
            '<div class="image-content__image-wrapper" style="--or-height-banner:520px;--or-height-banner_mobile:400px;">' +
              TWL.imgTag(it.poster, it.title, 'image-content__image scale-in transition', 'data-aspectratio="1.0"') +
              '<div class="video-banner" data-provider="hosted"><video playsinline autoplay loop muted preload="metadata" poster="' + TWL.esc(it.poster) + '"><source src="' + TWL.esc(it.video) + '" type="video/mp4"></video></div>' +
            '</div>' +
          '</div>' +
          '<a class="banner-overlay" href="' + TWL.esc(url) + '" target="_blank" rel="noopener noreferrer" aria-label="' + TWL.esc(it.title) + '"></a>' +
          '<figcaption><div class="position-relative"><div class="bg-des"></div>' +
            '<div class="position-relative" style="z-index: 3;"><h3 class="mb-0 h5">' + TWL.esc(it.title) + '</h3>' +
              '<div class="pt-1"><a href="' + TWL.esc(url) + '" target="_blank" rel="noopener noreferrer" class="btn btn-underline btn-underline-white">View more</a></div>' +
            '</div></div></figcaption>' +
        '</figure></div>';
    }).join('');
    host.innerHTML = '<div class="twl-engraving swiper-container"><div class="swiper-wrapper">' + slides + '</div></div>';

    // 4 cards across on desktop, 1.3 on a phone. Arrows + progress bar appear whenever there are more cards than fit.
    TWL.slider(TWL.qs('.twl-engraving', host), {
      slidesPerView: 1.3, spaceBetween: 16, grabCursor: true, keyboard: { enabled: true }, a11y: true,
      breakpoints: {
        576: { slidesPerView: 2.2, spaceBetween: 20 },
        768: { slidesPerView: 3, spaceBetween: 24 },
        992: { slidesPerView: 4, spaceBetween: 30 }
      }
    });
  }

  function stars() {
    var s = '';
    for (var i = 0; i < 5; i++) s += '<li class="rated">' + TWL.ICONS.star + '</li>';
    return '<ul class="rating mb-3">' + s + '</ul>';
  }

  function renderQuotes() {
    var t = TWL.site.testimonialsHome;
    var slides = '<div class="swiper-slide"><div class="quote__slide-wrapper carousel__slide-wrapper-- quote__slide-wrapper-first" style="--f-bg:#1e4342;--g-color-heading:#ffffff;--color-body-text:#ffffff;">' +
      '<div class="d-flex quote__slide quote__style_1 text-left"><div class="quote-wrap"><h3 class="mb-3 h5">' + TWL.esc(t.summary.heading) + '</h3><div class="text-body">' + t.summary.text + '</div></div></div></div></div>';
    slides += t.items.map(function (q) {
      return '<div class="swiper-slide"><div class="quote__slide-wrapper" style="--g-quote-square:#ffffff; --g-rate:#000000;">' +
        '<div class="d-flex quote__slide quote__style_1 text-left"><div class="quote-wrap" style="background-color:#ffffff">' + stars() +
          '<div class=" py-2 "><div class="txt-body">' + TWL.esc(q.text) + '</div></div>' +
          '<div class="d-flex align-items-center"><div class="text-left"><div class="mt-4 h6 mb-0">' + TWL.esc(q.name) + '</div></div></div>' +
        '</div></div></div></div>';
    }).join('');
    var host = TWL.qs('[data-render="home-quotes"]');
    host.innerHTML = '<div class="quotes-slider twl-quotes swiper-container" id="Quotes-home"><div class="swiper-wrapper">' + slides + '</div></div>';

    TWL.slider('#Quotes-home', {
      slidesPerView: 1, slidesPerGroup: 1, spaceBetween: 0, grabCursor: true,
      // Same steps as the live site's slick settings: 3 up on wide screens, 2 up on laptops, 1 up below 992px
      breakpoints: { 992: { slidesPerView: 2, slidesPerGroup: 2 }, 1201: { slidesPerView: 3, slidesPerGroup: 3 } }
    });
  }

  TWL.ready.then(function () {
    TWL.bindPage();
    renderCollections();
    renderTrendy();
    renderEngraving();
    renderQuotes();
  });
})();
