/* Collection page template.  URL: collection.html?handle=engraved-gifts
   Everything shown comes from data/collections.json + data/products.json. */
(function () {
  'use strict';
  var TWL = window.TWL;

  var SORTS = [
    { value: 'manual', label: 'Featured' },
    { value: 'title-ascending', label: 'Alphabetically, A-Z' },
    { value: 'title-descending', label: 'Alphabetically, Z-A' }
  ];

  function sorted(list, mode) {
    var out = list.slice();
    if (mode === 'title-ascending') out.sort(function (a, b) { return a.title.localeCompare(b.title); });
    if (mode === 'title-descending') out.sort(function (a, b) { return b.title.localeCompare(a.title); });
    return out;
  }

  function notFound(root) {
    document.title = 'Collection not found – The Writing Letters';
    root.innerHTML = '<div class="container text-center py-5 my-5"><h1 class="h2">Collection not found</h1>' +
      '<p class="mt-3"><a class="btn btn-outline" href="./">Back to home</a></p></div>';
  }

  function render(root, c) {
    var seo = ((TWL.seo || {}).collections || {})[c.handle] || {};
    TWL.applyMeta(seo.title || (c.title + ' – The Writing Letters'), seo.metaDescription || TWL.collectionCopy(c));
    var copy = TWL.collectionCopy(c);

    var products = TWL.collectionProducts(c.handle).filter(function (p) { return !p.hidden; });
    var count = products.length + (products.length === 1 ? ' product' : ' products');

    var hero =
      '<div id="shopify-section-template--19461238489226__collection-banner" class="shopify-section section">' +
        '<div class="collection-banner position-relative">' +
          '<div class="breadcrumbs-collection py-3">' +
            '<nav class="breadcrumbs container-fluid" role="navigation" aria-label="breadcrumbs"><ol class="breadcrumbs__list d-flex">' +
              '<li class="breadcrumbs__item"><a href="./" title="Home">Home</a><span class="breadcrumb__divider" aria-hidden="true">/</span></li>' +
              '<li class="breadcrumbs__item"><span class="breadcrumbs__link" aria-current="page">' + TWL.esc(c.title) + '</span></li>' +
            '</ol></nav>' +
          '</div>' +
          '<div class="image-content__image-wrapper d-flex align-items-center collection-hero collection-hero-banner" style="padding-top:100.0%;">' +
            (c.image ? TWL.imgTag(c.image, c.title + ' – hand-crafted by The Writing Letters', 'image-content__image scale-in', 'loading="eager" fetchpriority="high"') : '') +
            '<div class="py-5 collection-hero-container d-flex align-items-center justify-content-center"><div class="container text-center">' +
              '<h1 class="collection-hero__title h2">' + TWL.esc(c.title) + '</h1>' +
              (copy ? '<div class="collection-hero__description rte"><p>' + TWL.esc(copy) + '</p></div>' : '') +
            '</div></div>' +
          '</div>' +
        '</div>' +
      '</div>';

    var options = SORTS.map(function (s) { return '<option value="' + s.value + '"' + (s.value === 'manual' ? ' selected="selected"' : '') + '>' + s.label + '</option>'; }).join('');

    var grid =
      '<div id="shopify-section-template--19461238489226__product-grid" class="shopify-section section">' +
        '<div class="main-collection section-template--19461238489226__product-grid-padding container collection-horizontal">' +
          '<div class="">' +
            '<aside aria-labelledby="verticalTitle" class=" facets-wrapper facets-wrapper--no-filters horizontal" id="main-collection-filters">' +
              '<div class="facets-container"><div class="facets"><form id="FacetFiltersForm" class="facets__form" onsubmit="return false">' +
                '<div class="facet-filters sorting caption"><div class="facet-filters__field">' +
                  '<div class="facet-filters__label caption-large text-body"><label for="SortBy">Sort by:</label></div>' +
                  '<div class="select"><select name="sort_by" class="facet-filters__sort select__select caption-large" id="SortBy">' + options + '</select></div>' +
                '</div></div>' +
                '<div class="product-count light" role="status"><p id="ProductCountDesktop" class=" product-count__text text-body mb-0"><span id="ProductCount">' + count + '</span></p></div>' +
              '</form></div></div>' +
            '</aside>' +
            '<div id="ProductGridContainer"><div class="collection">' +
              '<ul id="product-grid" class="grid grid--2-col product-grid row grid--3-col-tablet grid--one-third-max grid--4-col-desktop grid--quarter-max"></ul>' +
            '</div></div>' +
          '</div>' +
        '</div>' +
      '</div>';

    root.innerHTML = hero + grid;

    var list = TWL.qs('#product-grid', root);
    function draw(mode) {
      list.innerHTML = sorted(products, mode).map(function (p) {
        return '<li class="grid__item js-col col-sm-6 col-6 col-lg-3">' + TWL.productCard(p) + '</li>';
      }).join('');
      if (!products.length) list.innerHTML = '<li class="grid__item col-12 text-center py-5">No products in this collection yet.</li>';
    }
    draw('manual');
    TWL.qs('#SortBy', root).addEventListener('change', function (e) { draw(e.target.value); });
  }

  TWL.ready.then(function () {
    var root = TWL.qs('#collection-root');
    var c = TWL.getCollection(TWL.handle());
    if (!c) { notFound(root); return; }
    render(root, c);
  });
})();
