/* The Writing Letters – shared code (layout, data, WhatsApp links, search, helpers)
   Every page loads this file, then its own page script (home.js / collection.js / product.js). */
(function () {
  'use strict';

  /* ---------- Icons (inline SVG, same artwork as the live site) ---------- */
  var ICONS = {
    phone: '<svg xmlns="http://www.w3.org/2000/svg" class="ionicon" viewBox="0 0 512 512"><path d="M451 374c-15.88-16-54.34-39.35-73-48.76-24.3-12.24-26.3-13.24-45.4.95-12.74 9.47-21.21 17.93-36.12 14.75s-47.31-21.11-75.68-49.39-47.34-61.62-50.53-76.48 5.41-23.23 14.79-36c13.22-18 12.22-21 .92-45.3-8.81-18.9-32.84-57-48.9-72.8C119.9 44 119.9 47 108.83 51.6A160.15 160.15 0 0083 65.37C67 76 58.12 84.83 51.91 98.1s-9 44.38 23.07 102.64 54.57 88.05 101.14 134.49S258.5 406.64 310.85 436c64.76 36.27 89.6 29.2 102.91 23s22.18-15 32.83-31a159.09 159.09 0 0013.8-25.8C465 391.17 468 391.17 451 374z" fill="none" stroke="currentColor" stroke-miterlimit="10" stroke-width="32"/></svg>',
    mail: '<svg xmlns="http://www.w3.org/2000/svg" class="svg-email" viewBox="0 0 512 512"><rect x="48" y="96" width="416" height="320" rx="40" ry="40" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="32"/><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="32" d="M112 160l144 112 144-112"/></svg>',
    hamburger: '<svg aria-hidden="true" fill="none" focusable="false" width="24" class="icon" viewBox="0 0 24 24"><path d="M1 19h22M1 12h22M1 5h22" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"></path></svg>',
    waGlyph: '<svg class="twl-cta__icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>',
    search: '<svg aria-hidden="true" fill="none" focusable="false" width="24" class="svg-search" viewBox="0 0 24 24"><path d="M10.364 3a7.364 7.364 0 1 0 0 14.727 7.364 7.364 0 0 0 0-14.727Z" stroke="currentColor" stroke-width="1.5" stroke-miterlimit="10"></path><path d="M15.857 15.858 21 21.001" stroke="currentColor" stroke-width="1.5" stroke-miterlimit="10" stroke-linecap="round"></path></svg>',
    star: '<svg aria-hidden="true" focusable="false" width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"></path></svg>',
    // Line-art star for the "Why Choose Us" service: same 82x82 grid and stroke style as package / pen / truck
    award: '<svg aria-hidden="true" focusable="false" role="presentation" class="icon icon-award" viewBox="0 0 82 82"><path d="M41 7l9.11 24.46 26.08 1.11-20.45 16.22 7.01 25.14L41 59.5 19.25 73.93l7.01-25.14L5.81 32.57l26.08-1.11L41 7Z" stroke-linejoin="round" stroke-linecap="round"></path></svg>',
    chevL: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M14.5 5.5 8 12l6.5 6.5"></path></svg>',
    chevR: '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M9.5 5.5 16 12l-6.5 6.5"></path></svg>',
    facebook: '<svg xmlns="http://www.w3.org/2000/svg" class="icon icon-facebook" viewBox="0 0 512 512"><path d="M480 257.35c0-123.7-100.3-224-224-224s-224 100.3-224 224c0 111.8 81.9 204.47 189 221.29V322.12h-56.89v-64.77H221V208c0-56.13 33.45-87.16 84.61-87.16 24.51 0 50.15 4.38 50.15 4.38v55.13H327.5c-27.81 0-36.51 17.26-36.51 35v42h62.12l-9.92 64.77H291v156.54c107.1-16.81 189-109.48 189-221.31z" fill-rule="evenodd"/></svg>',
    pinterest: '<svg xmlns="http://www.w3.org/2000/svg" class="icon icon-pin" viewBox="0 0 512 512"><path d="M256.05 32c-123.7 0-224 100.3-224 224 0 91.7 55.2 170.5 134.1 205.2-.6-15.6-.1-34.4 3.9-51.4 4.3-18.2 28.8-122.1 28.8-122.1s-7.2-14.3-7.2-35.4c0-33.2 19.2-58 43.2-58 20.4 0 30.2 15.3 30.2 33.6 0 20.5-13.1 51.1-19.8 79.5-5.6 23.8 11.9 43.1 35.4 43.1 42.4 0 71-54.5 71-119.1 0-49.1-33.1-85.8-93.2-85.8-67.9 0-110.3 50.7-110.3 107.3 0 19.5 5.8 33.3 14.8 43.9 4.1 4.9 4.7 6.9 3.2 12.5-1.1 4.1-3.5 14-4.6 18-1.5 5.7-6.1 7.7-11.2 5.6-31.3-12.8-45.9-47-45.9-85.6 0-63.6 53.7-139.9 160.1-139.9 85.5 0 141.8 61.9 141.8 128.3 0 87.9-48.9 153.5-120.9 153.5-24.2 0-46.9-13.1-54.7-27.9 0 0-13 51.6-15.8 61.6-4.7 17.3-14 34.5-22.5 48a225.13 225.13 0 0063.5 9.2c123.7 0 224-100.3 224-224S379.75 32 256.05 32z"/></svg>',
    instagram: '<svg xmlns="http://www.w3.org/2000/svg" class="icon icon-insta" viewBox="0 0 512 512"><path d="M349.33 69.33a93.62 93.62 0 0193.34 93.34v186.66a93.62 93.62 0 01-93.34 93.34H162.67a93.62 93.62 0 01-93.34-93.34V162.67a93.62 93.62 0 0193.34-93.34h186.66m0-37.33H162.67C90.8 32 32 90.8 32 162.67v186.66C32 421.2 90.8 480 162.67 480h186.66C421.2 480 480 421.2 480 349.33V162.67C480 90.8 421.2 32 349.33 32z"/><path d="M377.33 162.67a28 28 0 1128-28 27.94 27.94 0 01-28 28zM256 181.33A74.67 74.67 0 11181.33 256 74.75 74.75 0 01256 181.33m0-37.33a112 112 0 10112 112 112 112 0 00-112-112z"/></svg>',
    package: '<svg aria-hidden="true" focusable="false" role="presentation" class="icon icon-package" viewBox="0 0 82 82"><path d="M80 21v39L41 80 2 60V21L41 2l39 19Z"></path><path d="m2 21 39 20 38.571-19.807M41 41.478v38.338"></path><path d="m27.715 8.643 38.409 19.473v17.543l-11.617 6.067V33.83L16.098 14.355"></path></svg>',
    pen: '<svg aria-hidden="true" focusable="false" role="presentation" class="icon icon-plant-based" viewBox="0 0 82 82"><path d="M41 20.701V80M56.735 26.294c0 8.703-7.045 15.758-15.735 15.758s-15.735-7.055-15.735-15.758C25.265 14.719 41 2 41 2s15.735 12.719 15.735 24.294ZM30.479 46.972c6.145 6.154 6.145 16.132 0 22.285-6.145 6.154-16.107 6.154-22.252 0C.054 61.072 2.2 40.936 2.2 40.936s20.106-2.149 28.279 6.036Z"></path><path d="M41 77.861S27.525 60.403 10.092 50.177M51.412 46.972c-6.145 6.154-6.145 16.132 0 22.285 6.145 6.153 16.107 6.154 22.252 0 8.173-8.185 6.027-28.321 6.027-28.321s-20.106-2.149-28.279 6.036Z"></path><path d="M40.891 77.861s13.475-17.458 30.908-27.684"></path></svg>',
    truck: '<svg aria-hidden="true" focusable="false" role="presentation" class="icon icon-truck" viewBox="0 0 82 82"><path d="M7.238 68.717H1.867V2.12H58.4v16.736h3.886c9.755 0 17.663 7.908 17.663 17.663v32.199h-5.917M55.781 68.717H25.487"></path><path d="M58.334 42.124h15.068v-4.27c0-6.82-5.53-12.35-12.351-12.35h-2.718v16.62M73.909 70.236a9.125 9.125 0 1 0-18.013-2.931 9.125 9.125 0 0 0 18.013 2.93ZM25.367 70.235a9.125 9.125 0 1 0-18.012-2.931 9.125 9.125 0 0 0 7.54 10.471 9.125 9.125 0 0 0 10.472-7.54Z"></path><path d="M13.723 77.507c-3.966.658-7.937 1.51-11.857 2.593M60.373 76.736c-10.512-1.212-24.298-1.969-38.645-.451M79.768 80.121s-4.96-1.222-12.975-2.395"></path></svg>',
    shield: '<svg aria-hidden="true" focusable="false" role="presentation" class="icon icon-shield" viewBox="0 0 64 64"><path class="a" d="M21.18 31.69L28.54 39l15.91-15.88"></path><path class="a" d="M53 12.54v15.24a31.41 31.41 0 0 1-3.7 14.95A25.46 25.46 0 0 1 32 56a25.46 25.46 0 0 1-17.3-13.27A31.41 31.41 0 0 1 11 27.78V12.54C24.88 13.67 32 8 32 8s7.12 5.67 21 4.54z"></path></svg>',
    spPackage: '<svg aria-hidden="true" focusable="false" role="presentation" class="icon icon-package" viewBox="0 0 64 64"><path class="a" d="M32 54.52L10 41.95v-19.9L32 9.48l22 12.57v19.9L32 54.52z"></path><path class="a" d="M32 54.52v-19.9l22-12.57M32 34.62L10 22.05M41.7 15.02L21 28.33v8.38"></path></svg>',
    spTruck: '<svg aria-hidden="true" focusable="false" role="presentation" class="icon icon-truck" viewBox="0 0 64 64"><path class="a" d="M16.5 43.22H6.88V16.5h33.14v26.72H23.94M45.42 43.22h-5.4V30.4h17.1v12.82h-4.23M57.12 30.4l-6.41-8.56H40.02"></path><circle class="a" cx="20.24" cy="43.76" r="3.74"></circle><path class="a" d="M45.42 43.23a3.82 3.82 0 1 1 0 .37v-.37"></path></svg>',
    spRibbon: '<svg aria-hidden="true" focusable="false" role="presentation" class="icon icon-ribbon" viewBox="0 0 64 64"><path class="a" d="M28.57 42.31l-8.36 13.07-2.6-7.17-7.61.65 8.35-13.07a17.05 17.05 0 0 0 8.12 5.94 17.3 17.3 0 0 0 1.74.5zM54 48.86l-7.61-.65-2.61 7.17-8.36-13.07.37-.08a16.4 16.4 0 0 0 1.73-.5 17 17 0 0 0 8.12-5.93z"></path><path class="a" d="M49 25.64a16.79 16.79 0 0 1-3.14 9.85 3.55 3.55 0 0 1-.23.31 17 17 0 0 1-8.12 5.93 16.4 16.4 0 0 1-1.73.5l-.37.08a16.74 16.74 0 0 1-3.42.35 16.91 16.91 0 0 1-3.43-.35l-.36-.08a17.3 17.3 0 0 1-1.74-.5 17.05 17.05 0 0 1-8.12-5.94c-.07-.09-.15-.19-.22-.3A16.86 16.86 0 0 1 15 25.64a17 17 0 0 1 34 0z"></path><path class="a" d="M36.09 27.78l.96 5.63L32 30.75l-5.05 2.66.96-5.63-4.09-3.98 5.65-.82L32 17.86l2.53 5.12 5.64.82-4.08 3.98z"></path></svg>',
    note: '<svg width="24" height="25" viewBox="0 0 24 25" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M9 15.1833C12.5899 15.1833 15.5 13.8737 15.5 12.2583C15.5 10.6429 12.5899 9.33331 9 9.33331C5.41015 9.33331 2.5 10.6429 2.5 12.2583C2.5 13.8737 5.41015 15.1833 9 15.1833Z" stroke="black" stroke-linecap="round" stroke-linejoin="round"></path><path d="M2.5 12.2583V15.5083C2.5 17.1252 5.40875 18.4333 9 18.4333C12.5912 18.4333 15.5 17.1252 15.5 15.5083V12.2583" stroke="black" stroke-linecap="round" stroke-linejoin="round"></path><path d="M15.5 13.2902C18.4656 13.5664 20.7 14.7446 20.7 16.1583C20.7 17.7752 17.7912 19.0833 14.2 19.0833C12.6075 19.0833 11.145 18.8233 10.0156 18.4008" stroke="black" stroke-linecap="round" stroke-linejoin="round"></path><path d="M7.70001 18.3764V19.4083C7.70001 21.0252 10.6088 22.3333 14.2 22.3333C17.7913 22.3333 20.7 21.0252 20.7 19.4083V16.1583" stroke="black" stroke-linecap="round" stroke-linejoin="round"></path><path d="M21.5 6.30218C20.9687 6.28662 20.4451 6.38001 19.9524 6.57456C19.4596 6.76911 19.013 7.06483 18.6357 7.44615C18.2584 7.81969 17.9658 8.27106 17.7656 8.76911C17.5654 9.26716 17.4731 9.79635 17.4807 10.3333C17.4884 9.80413 17.3961 9.27495 17.2036 8.77689C17.0111 8.28662 16.7108 7.83526 16.3412 7.46172C15.9716 7.08818 15.525 6.79246 15.0399 6.59012C14.5549 6.39557 14.0313 6.2944 13.5 6.30997C14.0236 6.31775 14.5395 6.22436 15.0245 6.02981C15.5096 5.83526 15.9485 5.53954 16.3258 5.17378C16.6954 4.80024 16.988 4.35666 17.1882 3.87417C17.3884 3.3839 17.4884 2.8625 17.4807 2.33331C17.4807 2.8625 17.5731 3.39168 17.781 3.88195C17.9812 4.37222 18.2815 4.8158 18.6511 5.18934C19.0284 5.56288 19.475 5.85082 19.9601 6.04538C20.4528 6.23993 20.9687 6.33331 21.5 6.30997V6.30218Z" stroke="#1D1D1B" stroke-linecap="round" stroke-linejoin="round"></path></svg>',
    scrollTop: '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="m17.1 18.9 5.9-6.4L17.1 6m5.9 6.4H0" stroke="currentColor" stroke-width="2"></path></svg>',
    whatsapp: '<svg class="websensepro-whatsapp-icon" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" height="800" width="1200" viewBox="-93.2412 -156.2325 808.0904 937.395"><defs><linearGradient x1=".5" y1="0" x2=".5" y2="1" id="wa-a"><stop stop-color="#20B038" offset="0%"/><stop stop-color="#60D66A" offset="100%"/></linearGradient><linearGradient x1=".5" y1="0" x2=".5" y2="1" id="wa-b"><stop stop-color="#F9F9F9" offset="0%"/><stop stop-color="#FFF" offset="100%"/></linearGradient><linearGradient xlink:href="#wa-a" id="wa-f" x1="270.265" y1="1.184" x2="270.265" y2="541.56" gradientTransform="scale(.99775 1.00225)" gradientUnits="userSpaceOnUse"/><linearGradient xlink:href="#wa-b" id="wa-g" x1="279.952" y1=".811" x2="279.952" y2="560.571" gradientTransform="scale(.99777 1.00224)" gradientUnits="userSpaceOnUse"/><filter x="-.056" y="-.062" width="1.112" height="1.11" filterUnits="objectBoundingBox" id="wa-c"><feGaussianBlur stdDeviation="2" in="SourceGraphic"/></filter><filter x="-.082" y="-.088" width="1.164" height="1.162" filterUnits="objectBoundingBox" id="wa-d"><feOffset dy="-4" in="SourceAlpha" result="shadowOffsetOuter1"/><feGaussianBlur stdDeviation="12.5" in="shadowOffsetOuter1" result="shadowBlurOuter1"/><feComposite in="shadowBlurOuter1" in2="SourceAlpha" operator="out" result="shadowBlurOuter1"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.21 0" in="shadowBlurOuter1"/></filter><path d="M576.337 707.516c-.018-49.17 12.795-97.167 37.15-139.475L574 423.48l147.548 38.792c40.652-22.23 86.423-33.944 133.002-33.962h.12c153.395 0 278.265 125.166 278.33 278.98.025 74.548-28.9 144.642-81.446 197.373C999 957.393 929.12 986.447 854.67 986.48c-153.42 0-278.272-125.146-278.333-278.964z" id="wa-e"/></defs><g fill="none" fill-rule="evenodd"><g transform="matrix(1 0 0 -1 -542.696 1013.504)" fill="#000" fill-rule="nonzero" filter="url(#wa-c)"><use filter="url(#wa-d)" xlink:href="#wa-e" width="100%" height="100%"/><use fill-opacity=".2" xlink:href="#wa-e" width="100%" height="100%"/></g><path transform="matrix(1 0 0 -1 41.304 577.504)" fill-rule="nonzero" fill="url(#wa-f)" d="M2.325 274.421c-.014-47.29 12.342-93.466 35.839-134.166L.077 1.187l142.314 37.316C181.6 17.133 225.745 5.856 270.673 5.84h.12c147.95 0 268.386 120.396 268.447 268.372.03 71.707-27.87 139.132-78.559 189.858-50.68 50.726-118.084 78.676-189.898 78.708-147.968 0-268.398-120.386-268.458-268.358"/><path transform="matrix(1 0 0 -1 31.637 586.837)" fill-rule="nonzero" fill="url(#wa-g)" d="M2.407 283.847c-.018-48.996 12.784-96.824 37.117-138.983L.072.814l147.419 38.654c40.616-22.15 86.346-33.824 132.885-33.841h.12c153.26 0 278.02 124.724 278.085 277.994.026 74.286-28.874 144.132-81.374 196.678-52.507 52.544-122.326 81.494-196.711 81.528-153.285 0-278.028-124.704-278.09-277.98zm87.789-131.724l-5.503 8.74C61.555 197.653 49.34 240.17 49.36 283.828c.049 127.399 103.73 231.044 231.224 231.044 61.74-.025 119.765-24.09 163.409-67.763 43.639-43.67 67.653-101.726 67.635-163.469-.054-127.403-103.739-231.063-231.131-231.063h-.09c-41.482.022-82.162 11.159-117.642 32.214l-8.444 5.004L66.84 66.86z"/><path d="M242.63 186.78c-5.205-11.57-10.684-11.803-15.636-12.006-4.05-.173-8.687-.162-13.316-.162-4.632 0-12.161 1.74-18.527 8.693-6.37 6.953-24.322 23.761-24.322 57.947 0 34.19 24.901 67.222 28.372 71.862 3.474 4.634 48.07 77.028 118.694 104.88 58.696 23.146 70.64 18.542 83.38 17.384 12.74-1.158 41.11-16.805 46.9-33.03 5.791-16.223 5.791-30.128 4.054-33.035-1.738-2.896-6.37-4.633-13.319-8.108-6.95-3.475-41.11-20.287-47.48-22.603-6.37-2.316-11.003-3.474-15.635 3.482-4.633 6.95-17.94 22.596-21.996 27.23-4.053 4.643-8.106 5.222-15.056 1.747-6.949-3.485-29.328-10.815-55.876-34.485-20.656-18.416-34.6-41.16-38.656-48.116-4.053-6.95-.433-10.714 3.052-14.178 3.12-3.113 6.95-8.11 10.424-12.168 3.467-4.057 4.626-6.953 6.942-11.586 2.316-4.64 1.158-8.698-.579-12.172-1.737-3.475-15.241-37.838-21.42-51.576" fill="#FFF"/></g></svg>'
  };

  /* Any image that fails to load (e.g. file not added yet) is hidden so the grey placeholder box shows. */
  document.addEventListener('error', function (e) {
    if (e.target && e.target.tagName === 'IMG') e.target.style.visibility = 'hidden';
  }, true);

  /* The theme fades images in once lazysizes adds `.lazyloaded` (.scale-in is opacity:0 until then).
     We don't ship lazysizes, so mark every image as loaded once it has loaded (load events don't bubble -> capture). */
  document.addEventListener('load', function (e) {
    if (e.target && e.target.tagName === 'IMG') e.target.classList.add('lazyloaded');
  }, true);
  function markLoadedImages() {
    var imgs = document.images;
    for (var i = 0; i < imgs.length; i++) if (imgs[i].complete && imgs[i].naturalWidth) imgs[i].classList.add('lazyloaded');
  }
  document.addEventListener('DOMContentLoaded', markLoadedImages);
  window.addEventListener('load', markLoadedImages);

  /* ---------- Small helpers ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function qs(sel, root) { return (root || document).querySelector(sel); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function param(name) { return new URLSearchParams(location.search).get(name); }
  function getPath(obj, path) {
    return path.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, obj);
  }

  var TWL = {
    ICONS: ICONS, esc: esc, qs: qs, qsa: qsa, param: param,
    site: null, products: [], collections: []
  };
  window.TWL = TWL;

  /* ---------- URLs ---------- */
  // Pages live at /collections/<handle>/ and /products/<handle>/ (generated by scripts/build-pages.js).
  // Every page has <base href="./">, so these relative URLs resolve from the site root on any page.
  TWL.collectionUrl = function (handle) { return 'collections/' + encodeURIComponent(handle) + '/'; };
  TWL.productUrl = function (handle) { return 'products/' + encodeURIComponent(handle) + '/'; };
  // The handle of the page being shown: generated pages carry it on <body data-handle>,
  // the plain collection.html / product.html templates use ?handle=...
  TWL.handle = function () { return document.body.getAttribute('data-handle') || param('handle') || ''; };

  /* ---------- WhatsApp ---------- */
  TWL.waUrl = function (text) {
    return 'https://wa.me/' + TWL.site.whatsappNumber + '?text=' + encodeURIComponent(text);
  };
  TWL.waProduct = function (p) {
    var t = p.whatsappMessage || TWL.site.whatsapp.product;
    return TWL.waUrl(t.replace('{title}', p.title));
  };
  TWL.waGeneral = function () { return TWL.waUrl(TWL.site.whatsapp.general); };

  /* ---------- Data ---------- */
  TWL.load = function () {
    return Promise.all([
      fetch('data/site.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }),
      fetch('data/products.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }),
      fetch('data/collections.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }),
      // SEO copy is optional: the site still works if the file is missing
      fetch('data/seo.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).catch(function () { return {}; })
    ]).then(function (res) {
      TWL.site = res[0];
      TWL.products = res[1].products;
      TWL.collections = res[2].collections;
      TWL.seo = res[3] || {};
      return TWL;
    });
  };
  function plain(html) { return String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); }
  TWL.plain = plain;
  // 70-80 word banner copy for a collection (falls back to the Shopify description)
  TWL.collectionCopy = function (c) {
    var s = ((TWL.seo || {}).collections || {})[c.handle];
    return s && s.description ? s.description : plain(c.description);
  };
  // Product description paragraphs (falls back to the Shopify description)
  TWL.productCopy = function (p) {
    var s = ((TWL.seo || {}).products || {})[p.handle];
    return s && s.description && s.description.length ? s.description : [plain(p.description)];
  };
  // First collection that is a real category (not the "trendy" edit): used for the breadcrumb
  TWL.primaryCollection = function (p) {
    var h = (p.collections || []).filter(function (x) { return x !== 'trendy-collections'; })[0];
    return h ? TWL.getCollection(h) : null;
  };
  // Runtime <title>/description for the plain template pages (generated pages already have them in the HTML)
  TWL.applyMeta = function (title, description) {
    if (document.body.hasAttribute('data-prerendered')) return;
    document.title = title;
    var m = qs('meta[name="description"]');
    if (m) m.setAttribute('content', description);
  };
  TWL.getProduct = function (handle) {
    return TWL.products.filter(function (p) { return p.handle === handle; })[0] || null;
  };
  TWL.getCollection = function (handle) {
    return TWL.collections.filter(function (c) { return c.handle === handle; })[0] || null;
  };
  TWL.collectionProducts = function (handle) {
    var c = TWL.getCollection(handle);
    if (!c) return [];
    return c.products.map(TWL.getProduct).filter(Boolean);
  };

  /* ---------- Images ---------- */
  // Missing image files are hidden so the grey placeholder box (keeps the layout/aspect ratio) shows through.
  // Images are lazy-loaded and decoded off the main thread unless `extra` already sets loading=
  // (pass 'loading="eager" fetchpriority="high"' for the main image above the fold).
  TWL.imgTag = function (src, alt, cls, extra) {
    var lazy = extra && /loading=/.test(extra) ? '' : ' loading="lazy" decoding="async"';
    return '<img src="' + esc(src) + '" alt="' + esc(alt || '') + '"' + (cls ? ' class="' + cls + '"' : '') +
      (extra ? ' ' + extra : '') + lazy + ' onerror="this.style.visibility=\'hidden\'">';
  };

  /* ---------- Carousels ---------- */
  // Every Swiper carousel on the site goes through here so they all get the same controls:
  // a thin progress bar on the left and round prev/next arrows on the right, under the slides.
  // The controls hide themselves while every slide already fits on screen.
  TWL.slider = function (el, options) {
    if (typeof el === 'string') el = qs(el);
    if (!el) return null;
    var ui = document.createElement('div');
    ui.className = 'twl-slider-ui';
    ui.innerHTML =
      '<div class="swiper-scrollbar twl-slider-bar"></div>' +
      '<div class="twl-slider-arrows">' +
        '<button type="button" class="twl-arrow twl-arrow--prev" aria-label="Previous slide">' + ICONS.chevL + '</button>' +
        '<button type="button" class="twl-arrow twl-arrow--next" aria-label="Next slide">' + ICONS.chevR + '</button>' +
      '</div>';
    el.parentNode.insertBefore(ui, el.nextSibling);
    var o = Object.assign({ watchOverflow: true }, options, {
      scrollbar: { el: ui.querySelector('.twl-slider-bar'), draggable: true, hide: false },
      navigation: {
        prevEl: ui.querySelector('.twl-arrow--prev'), nextEl: ui.querySelector('.twl-arrow--next'),
        disabledClass: 'is-disabled', lockClass: 'is-locked'
      }
    });
    var sw = new Swiper(el, o);
    function sync() { ui.classList.toggle('is-hidden', !!sw.isLocked); }
    sw.on('lock', sync); sw.on('unlock', sync); sw.on('resize', sync); sw.on('breakpoint', sync);
    sync();
    return sw;
  };
  TWL.ratio = function (img) {
    if (!img || !img.width || !img.height) return 100;
    return (img.height / img.width) * 100;
  };

  /* ---------- Product card (used on home + collection) ---------- */
  TWL.productCard = function (p) {
    var first = p.images[0], second = p.images[1];
    var href = TWL.productUrl(p.handle), wa = TWL.waProduct(p);
    var label = TWL.site.productPage.whatsappLabel;
    var btn = function (extra) {
      return '<a href="' + esc(wa) + '" target="_blank" rel="noopener noreferrer" class="btn btn--full product-form__cart-submit btn-theme"' +
        ' aria-label="Contact on WhatsApp about ' + esc(p.title) + '">' + label + '</a>';
    };
    return '' +
      '<div class="product-card js-product-card product-card--style1 product-card--style9 info-false" data-price="0">' +
        '<div>' +
          '<div class="product-card__image-wr">' +
            '<a class="product-card__image js image-content__image-wrapper square" href="' + href + '" style="padding-top:' + TWL.ratio(first) + '%;">' +
              // `hover__hide-image` fades the first image out on hover to reveal the second one;
              // with only one image there is nothing to reveal, so the hover effect is left off.
              (first ? TWL.imgTag(first.src, first.alt || p.title, 'scale-in first-image' + (second ? ' hover__hide-image' : '')) : '') +
              (second ? TWL.imgTag(second.src, second.alt || p.title, 'transition second-image') : '') +
            '</a>' +
            '<div class="product-label rectangular_label"></div>' +
            '<div class="product-card__overlay d-flex justify-content-center flex-column"></div>' +
            '<div class="product-card-cart">' + btn() + '</div>' +
          '</div>' +
          '<div class="product-card__info text-left">' +
            '<a href="' + href + '" title="' + esc(p.title) + '" class=" d-block product-card__name ">' + esc(p.title) + '</a>' +
          '</div>' +
        '</div>' +
        '<div class="mobile-whatsapp-button">' + btn() + '</div>' +
      '</div>';
  };

  /* ---------- Layout: announcement bar, header, footer, extras ---------- */
  function renderAnnouncement(s) {
    var html =
      '<div id="shopify-section-sections--19461239734410__announcement-bar" class="shopify-section shopify-section-group-header-group header-announcement">' +
      '<announcement-bar><div class="announcement-bar"><div class="container-fluid"><div id="announcement-topbar"><div class="row align-items-center">' +
        '<div class="col-4 d-none d-lg-flex gap-4">' +
          '<div class="d-flex"><a href="tel:' + esc(s.phone) + '" class="d-inline-flex align-items-center">' + ICONS.phone + '<span class="pl-2">' + esc(s.phone) + '</span></a></div>' +
          '<div class="d-flex"><a href="mailto:' + esc(s.email) + '" class="d-inline-flex align-items-center">' + ICONS.mail + '<span class="pl-2">' + esc(s.email) + '</span></a></div>' +
        '</div>' +
        '<div class="col-lg-4 col-left col-12"><div class="text-center w-100 d-flex gap-2 justify-content-center text-body">' + esc(s.tagline) + '</div></div>' +
        '<div class="col-4 col-right text-right d-none d-lg-flex justify-content-end"><a href="' + esc(s.instagram.url) + '" target="_blank" rel="noopener">' + esc(s.instagram.handle) + '</a></div>' +
      '</div></div></div></div></announcement-bar></div>';
    qs('#site-announcement').innerHTML = html;
    var bar = qs('.announcement-bar');
    if (bar) document.documentElement.style.setProperty('--height-announcementbar', bar.offsetHeight + 'px');
  }

  /* Header
     mobile : [ search ]  [ logo ]  [ menu ]      (search left, hamburger right)
     desktop: [ nav links ]  [ logo ]  [ search + WhatsApp CTA ]
     The logo is NOT an <h1>: every page has exactly one <h1> of its own (hero / collection / product title). */
  var NAV_ITEMS = [
    { label: 'Home', href: './', key: 'index' },
    { label: 'Collections', mega: true, key: 'collection' },
    { label: 'Our Story', href: './#about' },
    { label: 'Contact', href: './#contact' }
  ];

  function megaPanel(s) {
    var cols = TWL.collections.filter(function (c) { return c.image && !c.hidden; });
    var cards = cols.map(function (c) {
      return '<li><a class="twl-mega__card" href="' + TWL.collectionUrl(c.handle) + '">' +
        '<span class="twl-mega__img">' + TWL.imgTag(c.image, c.title, '') + '</span>' +
        '<span class="twl-mega__name">' + esc(c.title) + '</span>' +
        '<span class="twl-mega__more">Explore</span></a></li>';
    }).join('');
    return '<div class="twl-mega" id="twl-mega" role="region" aria-label="Our collections"><div class="twl-mega__inner">' +
      '<div class="twl-mega__intro"><span class="twl-mega__eyebrow">Our Collections</span>' +
        '<p class="twl-mega__lead">Made by hand, made for you.</p>' +
        '<p class="twl-mega__text">' + esc(s.tagline) + '</p>' +
        '<a class="twl-mega__link" href="' + esc(TWL.waUrl(s.whatsapp.general)) + '" target="_blank" rel="noopener noreferrer">Have an idea? Let\u2019s talk</a></div>' +
      '<ul class="twl-mega__grid">' + cards + '</ul></div></div>';
  }

  /* Desktop "Collections" mega panel: opens on hover/focus/click, closes on Esc, outside click or leaving it */
  function bindMega() {
    var item = qs('.twl-nav__item--mega');
    if (!item) return;
    var btn = qs('.twl-nav__link', item), timer;
    function open() { clearTimeout(timer); item.classList.add('is-open'); btn.setAttribute('aria-expanded', 'true'); }
    function close() { item.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); }
    item.addEventListener('mouseenter', open);
    item.addEventListener('mouseleave', function () { timer = setTimeout(close, 160); });
    btn.addEventListener('click', function () { item.classList.contains('is-open') ? close() : open(); });
    item.addEventListener('focusout', function (e) { if (!e.relatedTarget || !item.contains(e.relatedTarget)) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { close(); } });
    document.addEventListener('click', function (e) { if (!item.contains(e.target)) close(); });
  }

  function renderHeader(s) {
    var page = (document.body.className.match(/template-(\w+)/) || [])[1] || '';
    var activeKey = page === 'product' ? 'collection' : page;
    var items = NAV_ITEMS.map(function (it) {
      var cur = it.key && it.key === activeKey;
      if (it.mega) {
        return '<li class="twl-nav__item twl-nav__item--mega' + (cur ? ' is-current' : '') + '">' +
          '<button type="button" class="twl-nav__link" aria-expanded="false" aria-controls="twl-mega" aria-haspopup="true">' + esc(it.label) +
            '<svg class="twl-nav__caret" viewBox="0 0 10 6" aria-hidden="true"><path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.2"/></svg></button>' +
          megaPanel(s) + '</li>';
      }
      return '<li class="twl-nav__item' + (cur ? ' is-current' : '') + '"><a class="twl-nav__link" href="' + it.href + '"' + (cur ? ' aria-current="page"' : '') + '>' + esc(it.label) + '</a></li>';
    }).join('');
    var html =
      '<div id="shopify-section-sections--19461239734410__header" class="shopify-section shopify-section-group-header-group section-header">' +
      '<header class="thick-lineactive logo-center-navigation-split size-header-normal section-sections--19461239734410__header site-header page-element is-moved-by-drawer header-sticky site-header--sticky site-header--full index-header twl-site-header" role="banner" data-section-type="header" data-sticky="sticky">' +
        '<div class="twl-header">' +
          '<div class="twl-header__side twl-header__left">' +
            '<nav class="twl-nav twl-only-desktop" aria-label="Primary"><ul class="twl-nav__list">' + items + '</ul></nav>' +
            '<button type="button" class="twl-icon-btn twl-only-mobile" data-open-search aria-label="Search">' + ICONS.search + '</button>' +
          '</div>' +
          '<div class="twl-header__logo col-logo"><div class="site-header__logo has-logo"><a href="./" class="site-header__logo-link" aria-label="' + esc(s.name) + ' \u2013 home"><img src="' + esc(s.logo) + '" width="710" height="132" alt="' + esc(s.name) + '" class="logo-dark" onerror="this.style.visibility=\'hidden\'"></a></div></div>' +
          '<div class="twl-header__side twl-header__right">' +
            '<button type="button" class="twl-icon-btn twl-only-desktop" data-open-search aria-label="Search">' + ICONS.search + '</button>' +
            '<a class="twl-cta twl-only-desktop" href="' + esc(TWL.waUrl(s.whatsapp.general)) + '" target="_blank" rel="noopener noreferrer" aria-label="Chat with ' + esc(s.name) + ' on WhatsApp">' + ICONS.waGlyph + '<span>Chat on WhatsApp</span></a>' +
            '<button type="button" class="twl-icon-btn twl-only-mobile" data-open-drawer aria-label="Open menu" aria-controls="NavDrawer">' + ICONS.hamburger + '</button>' +
          '</div>' +
        '</div>' +
      '</header></div>';
    qs('#site-header').innerHTML = html;
    bindMega();
    var hdr = qs('header.site-header');
    var onScroll = function () { hdr.classList.toggle('is-scrolled', window.pageYOffset > 8); };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    // The theme sizes the full-height hero from these variables
    var root = document.documentElement.style;
    root.setProperty('--height-announbar', '0px');
    var setHeights = function () {
      var h = qs('header.site-header');
      if (h) root.setProperty('--height-header', h.offsetHeight + 'px');
      var a = qs('.announcement-bar');
      if (a) root.setProperty('--height-announcementbar', a.offsetHeight + 'px');
    };
    setHeights();
    window.addEventListener('resize', setHeights);
  }

  function renderDrawer(s) {
    var links = '<li class="drawer__nav-item"><a href="./" class="drawer__nav-link drawer__nav-link--top-level">Home</a></li>' +
    TWL.collections.filter(function (c) { return c.inMenu; }).map(function (c) {
      return '<li class="drawer__nav-item"><a href="' + TWL.collectionUrl(c.handle) + '" class="drawer__nav-link drawer__nav-link--top-level">' + esc(c.title) + '</a></li>';
    }).join('') +
    '<li class="drawer__nav-item"><a href="./#about" class="drawer__nav-link drawer__nav-link--top-level">Our Story</a></li>' +
    '<li class="drawer__nav-item"><a href="./#contact" class="drawer__nav-link drawer__nav-link--top-level">Contact</a></li>';
    return '' +
      '<div id="NavDrawer" class="drawer drawer--right" role="dialog" aria-label="Menu"><div class="drawer__inner">' +
        '<div class="modal-header js-drawer-close py-4"><button type="button" class="close" aria-label="Close" data-close-drawer></button></div>' +
        '<ul class="drawer__nav menu-mobile-footer-content">' + links + '</ul>' +
        '<ul class="menu-mobile-footer drawer__nav">' +
          '<li class="drawer__nav-item drawer-nav__item--secondary"><a href="tel:' + esc(s.phoneDisplay) + '" class="drawer__nav-link drawer__nav-link--top-level font-weight-normal pr-1 d-flex align-items-center letter-spacing-0">' + ICONS.phone + '<span class="pl-2">' + esc(s.phoneDisplay) + '</span></a></li>' +
          '<li class="drawer__nav-item drawer-nav__item--secondary"><a href="mailto:' + esc(s.email) + '" class="drawer__nav-link drawer__nav-link--top-level font-weight-normal pr-1 d-flex align-items-center letter-spacing-0">' + ICONS.mail + '<span class="pl-2">' + esc(s.email) + '</span></a></li>' +
          '<li class="drawer__nav-item drawer-nav__item--secondary py-3 pl-2 d-flex"></li>' +
        '</ul>' +
      '</div></div>';
  }

  function renderFooter(s) {
    var items = s.services.map(function (it) {
      return '<div class="col-6 col-lg mb-4 mb-lg-0 services-item"><div><div class="media service-2 text-center">' +
        '<div class="media-body py-lg-5" style="background-color:rgba(0,0,0,0);">' +
          '<div class="mb-3 iconx8" style="color:#1e4342;">' + (ICONS[it.icon] || '') + '</div>' +
          '<h3 class="mt-0 mb-2 h6" style="color:#000000;">' + esc(it.title) + '</h3>' +
          '<div style="color:#5f6c79;">' + esc(it.text) + '</div>' +
        '</div></div></div></div>';
    }).join('');
    var html =
      '<div id="shopify-section-sections--19461239701642__service_WkeFq4" class="shopify-section shopify-section-group-footer-group index-section">' +
        '<div class="customstylesections--19461239701642__service_WkeFq4 block-icon-text"><div class="container">' +
          '<div class="section-block sv-bgsub-sections--19461239701642__service_WkeFq4" style="padding:0px 0px 0px 0px">' +
            '<div class="services-wrapper dots-negative"><div class="services-slider row mb-0">' + items + '</div></div>' +
          '</div></div></div></div>' +
      '<div id="shopify-section-sections--19461239701642__062de4af-6112-4c1c-afd5-d843383892f3" class="shopify-section shopify-section-group-footer-group index-section-custom">' +
        '<div class="customstylesections--19461239701642__062de4af-6112-4c1c-afd5-d843383892f3"><div class="container"><div class="section-block">' +
          '<div class="row justify-content-center"><div class="col-lg-7 col-12">' +
            '<div class="rte text-center txt-body-70"><p>' + esc(s.copyright) + '</p></div>' +
          '</div></div></div></div></div></div>';
    qs('#site-footer').innerHTML = html;
  }

  function renderExtras(s) {
    var extras = qs('#site-extras');
    if (!extras) return;
    extras.innerHTML =
      '<div class="progress-wrap"><svg class="progress-circle svg-content" width="100%" height="100%" viewBox="-1 -1 102 102"><path d="M50,1 a49,49 0 0,1 0,98 a49,49 0 0,1 0,-98"/></svg><span class="icon-arrow">' + ICONS.scrollTop + '</span></div>' +
      '<a href="' + esc(TWL.waUrl(s.whatsapp.floating)) + '" class="wsp-whatsapp" target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp">' + ICONS.whatsapp + '</a>' +
      renderDrawer(s) +
      '<div id="SearchOverlay" class="twl-search" hidden>' +
        '<div class="twl-search__panel">' +
          '<div class="container-fluid"><div class="d-flex align-items-center">' +
            '<label class="label-search mr-auto mb-0 text-uppercase small" for="SearchInput">WHAT ARE YOU LOOKING FOR?</label>' +
            '<button type="button" class="search-modal__close-button border-0" aria-label="Close" data-close-search><i class="icon-close"></i></button>' +
          '</div>' +
          '<div class="field d-flex"><input id="SearchInput" class="search__input field__input w-100 mr-atuo pl-0 pr-5 py-1" type="search" placeholder="Search Products..." autocomplete="off">' +
          '<span class="search__button">' + ICONS.search + '</span></div>' +
          '<div class="twl-search__results" id="SearchResults"></div></div>' +
        '</div>' +
        '<div class="twl-search__backdrop" data-close-search></div>' +
      '</div>';
  }

  /* ---------- Behaviour: drawer, search, scroll-to-top ---------- */
  var html = document.documentElement;
  // The hamburger sits on the right on mobile, so the drawer slides in from the right
  function openDrawer() { html.classList.add('js-drawer-open', 'js-drawer-open-right'); }
  function closeDrawer() { html.classList.remove('js-drawer-open', 'js-drawer-open-right'); }

  function openSearch() {
    var o = qs('#SearchOverlay'); o.hidden = false; html.classList.add('twl-search-open');
    setTimeout(function () { qs('#SearchInput').focus(); }, 30);
  }
  function closeSearch() {
    var o = qs('#SearchOverlay'); if (!o) return; o.hidden = true; html.classList.remove('twl-search-open');
  }
  function runSearch(q) {
    var out = qs('#SearchResults');
    q = q.trim().toLowerCase();
    if (!q) { out.innerHTML = ''; return; }
    var hits = TWL.products.filter(function (p) {
      if (p.hidden) return false;
      var hay = (p.title + ' ' + p.description.replace(/<[^>]+>/g, ' ') + ' ' + p.collections.join(' ')).toLowerCase();
      return hay.indexOf(q) !== -1;
    });
    if (!hits.length) { out.innerHTML = '<p class="twl-search__empty">No results found for “' + esc(q) + '”.</p>'; return; }
    out.innerHTML = hits.map(function (p) {
      var img = p.images[0];
      return '<a class="twl-search__item" href="' + TWL.productUrl(p.handle) + '">' +
        '<span class="twl-search__thumb">' + (img ? TWL.imgTag(img.src, p.title) : '') + '</span>' +
        '<span class="twl-search__title">' + esc(p.title) + '</span></a>';
    }).join('');
  }

  function bindBehaviour() {
    document.addEventListener('click', function (e) {
      if (e.target.closest('[data-open-drawer]')) { openDrawer(); return; }
      if (e.target.closest('[data-close-drawer]')) { closeDrawer(); return; }
      if (e.target.closest('#NavDrawer a')) { closeDrawer(); return; }  // same-page anchors (#about) don't reload, so close it
      if (e.target.closest('[data-open-search]')) { openSearch(); return; }
      if (e.target.closest('[data-close-search]')) { closeSearch(); return; }
      // clicking the dark overlay (page-container:after) closes the drawer
      if (html.classList.contains('js-drawer-open') && !e.target.closest('#NavDrawer') && !e.target.closest('[data-open-drawer]')) closeDrawer();
      var top = e.target.closest('.progress-wrap');
      if (top) window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeDrawer(); closeSearch(); }
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-open-search]')) { e.preventDefault(); openSearch(); }
    });
    var input = qs('#SearchInput');
    if (input) input.addEventListener('input', function () { runSearch(input.value); });

    // Accordions (Bootstrap-style data-toggle="collapse" without needing Bootstrap's JS)
    document.addEventListener('click', function (e) {
      var trigger = e.target.closest('[data-toggle="collapse"]');
      if (!trigger) return;
      var target = qs(trigger.getAttribute('data-target'));
      if (!target) return;
      var open = target.classList.contains('show');
      var parentSel = target.getAttribute('data-parent');
      if (parentSel && !open) {
        qsa('.collapse.show', qs(parentSel)).forEach(function (el) {
          el.classList.remove('show');
          qsa('[data-target="#' + el.id + '"]').forEach(function (t) { t.classList.add('collapsed'); t.setAttribute('aria-expanded', 'false'); });
        });
      }
      target.classList.toggle('show', !open);
      trigger.classList.toggle('collapsed', open);
      trigger.setAttribute('aria-expanded', open ? 'false' : 'true');
    });

    // scroll-to-top progress ring
    var wrap = qs('.progress-wrap'), path = wrap && qs('path', wrap);
    if (wrap && path) {
      var len = path.getTotalLength();
      path.style.strokeDasharray = len + ' ' + len;
      var update = function () {
        var scroll = window.pageYOffset, h = document.documentElement.scrollHeight - window.innerHeight;
        path.style.strokeDashoffset = h > 0 ? len - (scroll * len) / h : len;
        wrap.classList.toggle('active-progress', scroll > 50);
      };
      update();
      window.addEventListener('scroll', update, { passive: true });
    }
  }

  /* ---------- Declarative bindings used by page HTML ---------- */
  TWL.bindPage = function () {
    // <a data-wa="general"> -> general enquiry link ; <a data-wa-text="..."> -> custom message
    qsa('[data-wa]').forEach(function (a) { a.href = TWL.waGeneral(); a.target = '_blank'; a.rel = 'noopener noreferrer'; });
    qsa('[data-wa-text]').forEach(function (a) { a.href = TWL.waUrl(a.getAttribute('data-wa-text')); a.target = '_blank'; a.rel = 'noopener noreferrer'; });
    // data-bind="path.in.site.json" -> text/html
    qsa('[data-bind]').forEach(function (el) {
      var v = getPath(TWL.site.home, el.getAttribute('data-bind')) ;
      if (v == null) v = getPath(TWL.site, el.getAttribute('data-bind'));
      if (v != null) el.innerHTML = v;
    });
    // images that failed to load before onerror could be attached
    qsa('img[data-img]').forEach(function (img) {
      img.addEventListener('error', function () { img.style.visibility = 'hidden'; });
    });
    // forms that hand off to WhatsApp
    qsa('form[data-wa-form]').forEach(function (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var f = form.elements, lines = ['Hello, I have a question for The Writing Letters.'];
        if (f.name && f.name.value) lines.push('Name: ' + f.name.value);
        if (f.email && f.email.value) lines.push('Email: ' + f.email.value);
        if (f.phone && f.phone.value) lines.push('Phone: ' + f.phone.value);
        if (f.message && f.message.value) lines.push('Message: ' + f.message.value);
        window.open(TWL.waUrl(lines.join('\n')), '_blank', 'noopener');
      });
    });
  };

  /* ---------- Boot ---------- */
  TWL.ready = TWL.load().then(function () {
    var s = TWL.site;
    renderAnnouncement(s);
    renderHeader(s);
    renderFooter(s);
    renderExtras(s);
    bindBehaviour();
    return TWL;
  });
})();
