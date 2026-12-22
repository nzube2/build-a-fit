// Hand-fitted vector garments, following the approved jeans/dress pipeline.
// References and affiliate URLs are read from local files only. No networking.
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const refs = path.join(root, 'character-concepts/temu-tops/references');
const output = path.join(root, 'assets/avatar-dress-up/temu-tops');
fs.mkdirSync(output, { recursive: true });
const entries = JSON.parse(fs.readFileSync(path.join(refs, 'document-order.json'), 'utf8'));
const links = entries.flatMap(entry => entry.links);
const productIds = fs.readFileSync(path.join(refs, 'product-ids.txt'), 'utf8').split(/\s+/).filter(id => /^[A-Z0-9]{8,12}$/.test(id));
if (links.length !== 10 || productIds.length !== 10) throw Error('Expected ten locally supplied product references.');

const stroke = '#211b1b';
const p = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const seam = (d, colour = '#807779', width = 2, opacity = .55) => p(d, 'none', `stroke="${colour}" stroke-width="${width}" opacity="${opacity}" stroke-linecap="round" stroke-linejoin="round"`);
const shape = d => `<path id="shape" d="${d}"/>`;
const fittedTee = hem => `M 445 270 Q 415 279 382 285 Q 351 294 341 332 L 327 397 Q 355 414 393 419 Q 403 461 417 503 Q 423 540 405 ${hem} Q 513 ${hem+23} 621 ${hem} Q 604 549 609 505 Q 625 454 635 418 Q 666 414 696 397 L 683 330 Q 674 296 645 285 Q 612 276 580 270 Q 566 302 513 308 Q 463 302 445 270 Z`;
const softFolds = (hem, colour = '#000000') => `<g clip-path="url(#cut)">
  ${p(`M 386 306 Q 396 391 427 443 L 416 477 Q 402 410 386 306 Z M 637 305 Q 629 394 599 447 L 611 475 Q 629 412 637 305 Z`, colour, 'opacity=".25"')}
  ${p(`M 422 496 Q 506 521 594 492 Q 551 521 437 523 Z M 432 ${hem-54} Q 499 ${hem-28} 599 ${hem-50} Q 540 ${hem-16} 433 ${hem-37} Z`, colour, 'opacity=".18"')}
  ${seam(`M 411 ${hem-8} Q 514 ${hem+12} 615 ${hem-8}`, '#d8cbbe', 2, .25)}
</g>`;
const crew = `${p('M 445 270 Q 462 303 513 308 Q 564 303 580 270 L 575 282 Q 559 319 513 320 Q 464 317 450 283 Z', 'url(#rib)')}${seam('M 450 277 Q 465 309 513 314 Q 560 309 575 277', '#b8b0ab', 1.5, .35)}`;
function shell(d, base, light, dark, details = '', extraDefs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1536">
<defs>${shape(d)}<clipPath id="cut"><use href="#shape"/></clipPath>
<linearGradient id="fabric" x2="100%" y2="15%"><stop stop-color="${dark}"/><stop offset=".23" stop-color="${base}"/><stop offset=".46" stop-color="${light}"/><stop offset=".7" stop-color="${base}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
<linearGradient id="rib" x2="0" y2="100%"><stop stop-color="${dark}"/><stop offset=".5" stop-color="${base}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
<pattern id="grain" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M 0 1 H 4 M 1 0 V 4" stroke="${light}" stroke-width=".5" opacity=".12"/></pattern>
${extraDefs}</defs><use href="#shape" fill="url(#fabric)" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>
<use href="#shape" fill="url(#grain)"/>${details}</svg>`;
}
const teeDetails = hem => crew + seam('M 383 290 Q 384 349 393 419 M 644 290 Q 645 350 635 418') + seam('M 331 391 Q 358 405 391 409 M 637 408 Q 666 405 691 391', '#99918b', 1.5, .4) + softFolds(hem);
const star = (x, y, size, fill) => p(`M ${x} ${y-size} L ${x+size*.27} ${y-size*.27} L ${x+size} ${y-size*.22} L ${x+size*.43} ${y+size*.22} L ${x+size*.61} ${y+size} L ${x} ${y+size*.5} L ${x-size*.61} ${y+size} L ${x-size*.43} ${y+size*.22} L ${x-size} ${y-size*.22} L ${x-size*.27} ${y-size*.27} Z`, fill);
const laceDefs = `<pattern id="lace" width="34" height="38" patternUnits="userSpaceOnUse"><path d="M 17 17 C 1 17 4 2 12 7 C 16 -3 27 2 24 10 C 37 8 36 24 26 23 C 30 35 15 37 14 26 C 2 34 -2 18 10 17 M 17 20 Q 6 29 5 38 M 5 33 Q 18 27 20 37" fill="none" stroke="#777177" stroke-width="1.5"/><circle cx="17" cy="17" r="3" fill="#777177"/></pattern>`;
const whiteCorset = 'M 400 351 Q 453 329 510 362 Q 567 331 626 351 Q 629 391 617 430 Q 611 488 601 536 Q 557 562 513 587 Q 468 564 425 536 Q 414 486 408 433 Q 396 391 400 351 Z';
const blackCorset = 'M 400 358 Q 425 338 460 342 Q 495 343 512 365 Q 535 341 568 342 Q 602 338 627 358 Q 625 405 615 443 L 607 540 Q 558 552 512 578 Q 465 555 416 540 L 409 441 Q 398 400 400 358 Z';
const organza = (white = false) => {
  const colour = white ? '#f3eff0' : '#252127';
  return `<g fill="${colour}" stroke="${white ? '#c5c0c4' : '#141116'}" stroke-width="2">
    ${p('M 398 351 Q 369 341 345 347 Q 327 369 328 393 Q 354 418 394 409 L 409 386 Z', colour)}
    ${p('M 626 351 Q 658 341 682 347 Q 698 370 695 394 Q 669 418 631 409 L 616 386 Z', colour)}
  </g>${Array.from({ length: 7 }, (_, i) => seam(`M ${341+i*8} 351 Q ${333+i*9} 380 ${341+i*8} 403`, white ? '#aaa4ab' : '#645a61', 1.4, .5) + seam(`M ${637+i*8} 351 Q ${649+i*8} 380 ${640+i*8} 403`, white ? '#aaa4ab' : '#645a61', 1.4, .5)).join('')}`;
};
const corsetBoning = (light, hem) => ['M 441 391 Q 432 466 448 547', 'M 472 402 Q 461 473 480 563', 'M 549 402 Q 562 475 546 563', 'M 581 393 Q 591 467 575 547'].map(d => seam(d, light, 4, .65) + seam(d, '#0e0b0e', 1.3, .7)).join('') + seam(`M 511 390 L 511 ${hem}`, light, 4, .7);
const clasps = (start, end, colour) => Array.from({ length: Math.ceil((end-start)/26) }, (_, i) => `<g transform="translate(512 ${start+i*26})">${seam('M -3 -3 L 3 -3 Q 7 0 3 3 L -3 3', colour, 2, .95)}</g>`).join('');
const mandarin = 'M 451 264 Q 442 278 418 286 L 399 295 Q 408 336 409 378 Q 404 434 417 483 L 409 595 Q 448 617 485 610 L 511 550 L 539 610 Q 577 616 616 595 L 608 483 Q 622 432 617 378 Q 618 333 626 295 L 605 286 Q 581 278 572 264 L 572 251 Q 515 277 451 251 Z';
const polo = 'M 444 271 Q 414 277 374 286 Q 340 302 326 346 L 300 434 Q 340 461 389 453 L 405 427 Q 420 500 403 563 L 391 639 Q 510 663 634 639 L 621 560 Q 606 503 623 427 L 639 453 Q 687 461 727 434 L 700 346 Q 686 302 650 286 Q 609 277 580 271 Q 554 288 514 292 Q 473 288 444 271 Z';
const poloStripes = Array.from({ length: 7 }, (_, i) => `<g clip-path="url(#cut)">${seam(`M 291 ${317+i*47} Q 510 ${339+i*47} 735 ${317+i*47}`, '#593538', 8, 1)}${seam(`M 291 ${330+i*47} Q 510 ${352+i*47} 735 ${330+i*47}`, '#6b4549', 3, .95)}</g>`).join('');
const slouch = 'M 365 282 Q 406 274 447 285 Q 502 328 636 337 L 682 350 Q 718 380 738 437 L 773 511 Q 803 560 821 710 Q 823 738 793 761 L 749 760 Q 715 744 693 690 L 644 552 Q 646 593 664 642 Q 593 671 512 662 Q 429 669 352 641 Q 373 582 367 530 L 322 681 Q 304 724 273 760 L 235 758 Q 210 746 211 716 L 278 532 Q 307 462 308 389 Q 318 325 344 294 Q 353 284 365 282 Z';
const slouchFolds = softFolds(640) + ['M 363 331 Q 391 394 387 476 Q 384 512 398 548', 'M 634 365 Q 611 427 625 501 Q 635 542 619 584', 'M 323 411 Q 345 473 320 548', 'M 709 419 Q 695 482 729 548', 'M 405 570 Q 474 611 503 606', 'M 533 608 Q 597 610 637 577', 'M 290 611 Q 320 660 295 711', 'M 736 606 Q 766 660 778 706'].map(d => seam(d, '#898780', 3, .2)).join('');
const wideTee = 'M 365 284 Q 410 278 446 286 Q 505 332 638 338 L 682 353 Q 700 374 712 421 L 748 474 Q 706 506 644 494 L 622 456 Q 616 518 654 620 Q 513 651 364 620 Q 402 518 387 456 L 366 494 Q 304 506 264 474 L 300 421 Q 313 374 337 353 Q 348 331 365 284 Z';
const crochet = 'M 443 273 L 417 280 Q 366 288 350 314 Q 337 337 331 400 Q 360 419 396 418 L 405 400 Q 414 471 404 524 L 392 599 Q 451 618 503 612 L 513 601 L 523 612 Q 577 618 635 599 L 623 524 Q 612 470 620 400 L 631 418 Q 668 420 697 400 Q 681 337 668 314 Q 646 288 610 280 L 583 273 Q 574 327 513 330 Q 452 327 443 273 Z';
const crochetDefs = `<pattern id="knit" width="12" height="9" patternUnits="userSpaceOnUse"><path d="M 0 0 L 6 7 L 12 0 M 0 9 L 6 2 L 12 9" fill="none" stroke="#c2a47b" stroke-width="1" opacity=".75"/></pattern>`;
const crochetDetails = `<g clip-path="url(#cut)">${Array.from({length: 14}, (_, i) => p(`M 300 ${280+i*24} Q 512 ${292+i*24} 724 ${280+i*24} L 724 ${285+i*24} Q 512 ${297+i*24} 300 ${285+i*24} Z`, '#d7c09a')).join('')}<use href="#shape" fill="url(#knit)"/></g>` + seam('M 443 273 Q 452 327 513 330 Q 574 327 583 273', '#281811', 9, 1) + seam('M 513 333 L 513 601', '#4a3022', 8, 1) + [361,450,538].map(y=>star(513,y,14,'#dbc18b')).join('') + softFolds(604);
const spiderGraphic = `<g opacity=".55" stroke="#c3c0b7" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M 513 425 C 500 421 494 432 498 447 C 501 458 513 461 520 451 C 528 440 523 429 513 425 Z" fill="#c3c0b7" stroke="none"/><path d="M 507 438 Q 498 447 511 454 Q 521 448 517 438" stroke-width="2"/>${['M 503 431 Q 484 419 467 399 L 450 381','M 500 438 Q 480 433 457 434 L 439 443','M 501 446 Q 481 451 461 468 L 448 487','M 506 453 Q 493 469 487 490 L 485 510','M 520 430 Q 540 416 554 395 L 569 379','M 522 438 Q 545 432 565 436 L 584 446','M 521 446 Q 543 453 560 470 L 574 491','M 517 454 Q 530 470 536 491 L 539 510'].map(d=>seam(d,'#c3c0b7',3.3,.85)).join('')}${seam('M 503 430 Q 514 423 522 432 M 500 440 Q 509 435 518 439 M 502 450 Q 512 445 521 448','#c3c0b7',1.4,.85)}</g><g font-family="Arial,sans-serif" fill="#c3c0b7" opacity=".57" text-anchor="middle"><text x="512" y="397" font-size="11" font-weight="700" letter-spacing=".6">DON’T TOUCH THE</text><text x="512" y="412" font-size="11" font-weight="700" letter-spacing=".8">BOTTOM LINE</text><text x="512" y="499" font-size="9" font-style="italic">Respect Me.</text></g>`;
const garments = [
  ['black-star-graphic-tee', 'Black star graphic crop tee', shell(fittedTee(610), '#101012', '#242429', '#050506', teeDetails(610) + `<defs><linearGradient id="metal" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".48" stop-color="#aeb0c1"/><stop offset=".72" stop-color="#f3f1ff"/><stop offset="1" stop-color="#737583"/></linearGradient></defs><g transform="rotate(-6 512 388)">${p('M 446 354 L 452 369 L 468 375 L 452 381 L 446 397 L 440 381 L 424 375 L 440 369 Z','url(#metal)')}${p('M 426 375 L 432 377 L 426 379 L 424 385 L 422 379 L 416 377 L 422 375 Z','url(#metal)')}<ellipse cx="521" cy="388" rx="94" ry="27" transform="rotate(-8 521 388)" fill="none" stroke="url(#metal)" stroke-width="6"/><path d="M 436 401 Q 505 414 603 371 Q 575 415 475 422 L 441 415 Z" fill="url(#metal)"/><text x="516" y="392" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-size="25" font-style="italic" font-weight="900" letter-spacing="-1.5" fill="url(#metal)" stroke="#6f707c" stroke-width=".8" paint-order="stroke">STAR GIRL</text></g>`)],
  ['white-ruffle-corset', 'White ruffle off-shoulder corset', shell(whiteCorset, '#e2dfe2', '#faf8f9', '#b8b5bd', `<g clip-path="url(#cut)"><use href="#shape" fill="url(#lace)" opacity=".15"/></g>${corsetBoning('#fdfafd',571)}${clasps(389,553,'#62616a')}${organza(true)}${Array.from({length:16},(_,i)=>seam(`M ${333+i*22} ${345+Math.sin(i)*5} q 8 -20 14 -7 q 7 10 11 -3`, '#f1eef3', 12, .95)).join('')}`, laceDefs)],
  ['black-lace-bustier', 'Black lace puff-sleeve bustier', shell(blackCorset, '#242027', '#454047', '#09080b', `<g clip-path="url(#cut)"><use href="#shape" fill="url(#lace)" opacity=".75"/></g>${p('M 400 358 Q 455 327 512 365 Q 563 330 627 358 Q 625 405 570 413 Q 532 420 512 384 Q 489 419 451 413 Q 401 409 400 358 Z','url(#fabric)','stroke="#0b090c" stroke-width="3"')}${corsetBoning('#685c65',565)}${clasps(405,548,'#918690')}${organza()}`, laceDefs)],
  ['black-mandarin-lace-top', 'Black floral mandarin-collar top', shell(mandarin, '#232124', '#3e383e', '#0b0b0e', `<g clip-path="url(#cut)"><use href="#shape" fill="url(#lace)" opacity=".7"/></g>${seam('M 451 251 L 451 264 Q 514 290 572 264 L 572 251','#655e62',2,.8)}${seam('M 511 277 L 511 548','#0b090c',4,1)}${Array.from({length:6},(_,i)=>`<g transform="translate(512 ${307+i*36})">${seam('M -15 0 Q -4 -7 0 0 Q 5 7 16 0 M -9 -3 L 9 3', '#08080a', 4, 1)}</g>`).join('')}${softFolds(602)}`, laceDefs)],
  ['pink-striped-polo', 'Pink and burgundy oversized polo', shell(polo, '#e3bcc1', '#f5d8d8', '#b88993', poloStripes + p('M 444 271 Q 474 279 512 292 L 478 345 L 430 310 Z','#e8bfc8','stroke="#a87583" stroke-width="2"') + p('M 580 271 Q 552 279 512 292 L 546 345 L 594 310 Z','#e8bfc8','stroke="#a87583" stroke-width="2"') + p('M 506 293 L 520 293 L 520 393 L 506 393 Z','#edc7cd') + [318,350,381].map(y=>`<circle cx="513" cy="${y}" r="3" fill="#f8ede8" stroke="#b38c92"/>`).join('') + softFolds(639))],
  ['black-slouch-sweater', 'Black off-shoulder slouch sweater', shell(slouch, '#191919', '#30302f', '#080909', slouchFolds + seam('M 365 282 Q 406 274 447 285 Q 502 328 636 337','#777772',5,.8) + seam('M 352 641 Q 512 669 664 642','#777772',4,.4) + [0,1,2].map(i=>seam(`M ${212+i*8} ${716+i*7} Q ${232+i*8} ${736+i*7} ${274+i*2} ${746+i*7} M ${814-i*7} ${718+i*7} Q ${790-i*7} ${738+i*7} ${746-i*2} ${748+i*7}`,'#817e76',2,.38)).join('') + [[410,294],[461,304],[520,315],[577,326],[622,334]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="3.2" fill="#d8d1c5" stroke="#494743" stroke-width="1"/>`).join(''))],
  ['washed-charcoal-graphic-top', 'Washed charcoal off-shoulder graphic tee', shell(wideTee, '#4b4b49', '#656562', '#343433', softFolds(614) + seam('M 365 284 Q 410 278 446 286 Q 505 332 638 338','#a5a39b',4,.6) + spiderGraphic) ],
  ['brown-striped-crochet-top', 'Brown and cream striped crochet top', shell(crochet, '#59402d', '#785b3b', '#342116', crochetDetails, crochetDefs)],
];
const rows = [220,280,360,425,610,735,950,1220,1500];
const fits = { small: [1,1,.98,.93,.90,.87,.91,.96,1], medium: Array(9).fill(1), large: [1,1,1.02,1.08,1.12,1.14,1.10,1.05,1] };
// Final hand-checked cutouts for the detailed product art assets. Coordinates
// follow the avatar's native 1024 x 1536 canvas; each size keeps its own fit.
const paintedCutouts = {
  'white-ruffle-corset': {
    file: '../../../character-concepts/temu-tops/references/external-corset.png',
    small: { x: 333, y: 297, width: 358, height: 285 },
    medium: { x: 325, y: 296, width: 374, height: 289 },
    large: { x: 312, y: 295, width: 400, height: 295 },
    thumbnail: '322 293 380 295',
    keepNeckline: true,
    cutoutBounds: [58,218,908,726],
    outline: [
      [60,299],[91,280],[91,265],[156,247],[173,255],[172,221],[190,223],[205,245],[218,251],[225,268],[250,275],[280,288],[307,287],[317,300],[349,301],[383,319],[415,319],[438,337],[459,348],[475,375],[496,381],[512,403],
      [527,381],[550,374],[564,352],[585,341],[604,320],[640,318],[674,301],[706,300],[725,285],[748,287],[775,270],[795,260],[808,246],[825,242],[826,221],[850,220],[850,251],[872,245],[932,261],[935,280],[963,297],[954,324],[937,342],[930,368],[905,375],[890,401],[864,407],[855,421],[827,428],[812,447],[786,448],[769,461],[748,451],[721,452],
      [704,506],[690,553],[680,598],[677,629],[684,671],[702,708],[729,756],[714,789],[677,831],[629,870],[578,908],[519,942],[512,921],[505,942],[454,918],[401,884],[353,846],[319,807],[294,757],[319,711],[339,668],[348,629],[344,596],[333,550],[317,499],[302,451],
      [282,448],[276,463],[252,465],[232,445],[212,446],[193,431],[173,428],[150,406],[127,403],[111,382],[91,374],[88,353],[66,326]
    ],
  },
  'black-mandarin-lace-top': {
    file: '../../../character-concepts/temu-tops/references/external-mandarin.png',
    small: { x: 360, y: 242, width: 304, height: 354 },
    medium: { x: 350, y: 240, width: 324, height: 359 },
    large: { x: 334, y: 239, width: 356, height: 366 },
    thumbnail: '348 238 328 364',
    keepNeckline: true,
    cutoutBounds: [252,118,520,790],
    outline: [
      [253,223],[308,208],[370,188],[414,172],[435,133],[441,147],[457,166],[486,184],[503,202],[512,229],[522,201],[538,183],[565,166],[582,146],[587,133],[609,172],[659,193],[714,207],[770,223],[755,248],[759,269],[751,304],[739,328],[745,349],[731,382],[715,413],
      [713,471],[699,520],[685,565],[675,611],[670,659],[679,697],[706,764],[736,832],[720,856],[692,852],[672,877],[635,867],[607,890],[580,894],[559,905],[544,895],[535,851],[512,843],[490,851],[480,894],[459,906],[430,895],[405,886],[383,869],[354,880],[332,855],[306,861],[287,837],[305,785],[325,735],[348,680],[351,647],[345,610],[336,561],[321,519],[311,468],[309,412],[290,388],[280,369],[284,340],[274,314],[265,296],[266,270],[268,249]
    ],
  },
  'black-star-graphic-tee': {
    file: 'black-star-graphic-tee-art.png',
    small: { x: 315, y: 260, width: 394, height: 339 },
    medium: { x: 302, y: 260, width: 420, height: 338 },
    large: { x: 284, y: 258, width: 456, height: 339 },
    thumbnail: '286 252 452 355',
    crop: 22,
  },

  'pink-striped-polo': {
    file: 'pink-striped-polo-art.png',
    small: { x: 254, y: 226, width: 516, height: 417 },
    medium: { x: 240, y: 226, width: 544, height: 425 },
    large: { x: 222, y: 224, width: 580, height: 433 },
    thumbnail: '240 232 544 412',
    neckline: [.402, .038, .148],
  },
  'black-slouch-sweater': {
    file: 'black-slouch-sweater-art.png',
    small: { x: 224, y: 258, width: 576, height: 487 },
    medium: { x: 199, y: 258, width: 626, height: 500 },
    large: { x: 164, y: 258, width: 696, height: 512 },
    thumbnail: '195 247 634 507',
    keepNeckline: true,
  },
  'washed-charcoal-graphic-top': {
    file: 'washed-charcoal-graphic-top-art.png',
    small: { x: 268, y: 255, width: 488, height: 398 },
    medium: { x: 247, y: 253, width: 530, height: 413 },
    large: { x: 228, y: 251, width: 568, height: 427 },
    thumbnail: '240 250 544 423',
    crop: -20,
    keepNeckline: true,
  },
};
function fit(art, widths) {
  return art.replace(/ d="([^"]+)"/g, (attribute, data) => ' d="' + data.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (pair,x,y) => {
    const upper = rows.findIndex(row => row > Number(y));
    if (upper < 1) return pair;
    const t = (y-rows[upper-1])/(rows[upper]-rows[upper-1]);
    const width = widths[upper-1] + (widths[upper]-widths[upper-1])*t*t*(3-2*t);
    return `${(512+(x-512)*width).toFixed(2)} ${y}`;
  }) + '"');
}
const catalog = [];
garments.forEach(([slug,name,art],index) => {
  // References retain the original numbering. Products 1 and 3 have been retired.
  const i = index === 0 ? 1 : index + 2;
  const id = 'temu-' + slug;
  fs.writeFileSync(path.join(root, 'character-concepts/temu-tops', slug+'.svg'), art);
  for (const [size,widths] of Object.entries(fits)) fs.writeFileSync(path.join(output, `${slug}-${size}.svg`), size==='medium'?art:fit(art,widths));
  fs.writeFileSync(path.join(output, slug+'-thumbnail.svg'), art.replace('0 0 1024 1536', i===7?'237 258 555 535':'290 245 445 430'));
  catalog.push({id,slug,name,productId:productIds[i],url:links[i],reference:`image${i+1}.png`,retailer:'Temu',affiliate:true});
});
// Width multipliers at avatar heights, from collar to hem (S, M, L).
const contours = {
  'white-ruffle-corset': [
    [315,1,1,1],[376,1.05,1.06,1.08],[409,1.29,1.29,1.31],
    [450,1.35,1.38,1.42],[500,1.32,1.35,1.39],[550,1.15,1.17,1.22],[600,1.12,1.14,1.18]
  ],
  'black-mandarin-lace-top': [
    [245,.95,.93,.85],[292,1.01,.98,.94],[365,1.06,1.07,1.06],
    [430,.98,1,1],[475,.92,.95,.98],[520,.91,.94,.97],[561,.84,.88,.94],[604,.85,.89,.95]
  ],

  'black-star-graphic-tee': [
    [260,1,1,1],[289,1.12,1.07,1.02],[316,1.13,1.07,1.01],
    [354,1.02,.98,.95],[421,1.01,1,1],[497,.96,.99,1],
    [550,.95,.98,1],[610,.95,.99,1.02]
  ],
  'pink-striped-polo': [
    [253,1,1,1],[284,1.12,1.08,1.04],[316,1.14,1.09,1.05],
    [350,1.08,1.05,1.02],[420,1,1,1]
  ],
  'black-slouch-sweater': [
    [250,1,1,1],[315,1.07,1.04,1.01],[402,1.08,1.06,1.03],
    [520,.95,.95,.93],[635,.88,.89,.91],[690,.91,.92,.93],[735,1,1,1]
  ],
  'washed-charcoal-graphic-top': [
    [245,1,1,1],[315,1.10,1.08,1.05],[388,1.02,1.01,1],
    [470,.91,.92,.93],[550,.91,.93,.95],[680,.97,.99,1.01]
  ],
};
const {execFileSync}=require('node:child_process');
function ffmpeg(args,input) {
  return execFileSync('ffmpeg',['-loglevel','error',...args],{input,maxBuffer:8000000});
}
function insideOutline(x, y, outline) {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [ax, ay] = outline[i];
    const [bx, by] = outline[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}
for (const [slug,cutout] of Object.entries(paintedCutouts)) {
  const file = path.join(output,cutout.file);
  const raw = ['-f','rawvideo','-pix_fmt','rgba'];
  const [leftEdge, topEdge, cropWidth, cropHeight] = cutout.cutoutBounds ?? [];
  const w = cutout.outline ? 520 : fs.readFileSync(file).readUInt32BE(16);
  const filters = cutout.outline ? ['-vf', `crop=${cropWidth}:${cropHeight}:${leftEdge}:${topEdge},scale=${w}:-1`] : [];
  const source = ffmpeg(['-i',file,...filters,...raw,'pipe:1']);
  const h = source.length/(4*w);
  if (cutout.outline) {
    for (let row = 0; row < h; row++) for (let col = 0; col < w; col++) {
      let samples = 0;
      for (const dy of [.25,.75]) for (const dx of [.25,.75]) {
        if (insideOutline(leftEdge+(col+dx)*cropWidth/w, topEdge+(row+dy)*cropHeight/h, cutout.outline)) samples++;
      }
      source[(row*w+col)*4+3] = Math.round(samples*255/4);
    }
  }
  const curve = contours[slug];
  for (const [index,size] of Object.keys(fits).entries()) {
    const {x,y,width,height} = cutout[size];
    const pixels = Buffer.alloc(source.length);
    for (let row=0; row<h; row++) {
      const level = y+height*row/h;
      // Anchor the upper garment and adjust length below the chest.
      const crop = cutout.crop ?? 0;
      const sourceY = level < 455 ? level-y : level-y + crop*(level-455)/(y+height-455);
      const sourceRow = Math.floor(h*sourceY/(height+crop));
      const next = curve.findIndex(point=>point[0]>level);
      const a = curve[next<0 ? curve.length-1 : Math.max(0,next-1)];
      const b = curve[next] ?? a;
      const t = a===b ? 0 : (level-a[0])/(b[0]-a[0]);
      const scale = a[index+1]+(b[index+1]-a[index+1])*t*t*(3-2*t);
      for (let col=0; col<w; col++) {
        const u = .5+(col/w-.5)/scale;
        if (u<0 || u>=1) continue;
        const [left,top,bottom] = cutout.neckline ?? [.35,0,.13];
        const distance = (u-.5)/(.5-left);
        if (!cutout.keepNeckline && sourceRow/h < bottom-(bottom-top)*distance*distance) continue;
        const src = (sourceRow*w+Math.floor(u*w))*4;
        pixels.writeUInt32LE(source.readUInt32LE(src),(row*w+col)*4);
      }
    }
    const render = (box, thumbnail = false) => {
      const format = 'webp';
      const resize = thumbnail ? ['-vf', 'scale=160:160:force_original_aspect_ratio=decrease'] : [];
      const encoder = ['-c:v','libwebp','-quality',thumbnail ? '85' : '91'];
      const bitmap = ffmpeg([...raw,'-s',w+'x'+h,'-i','pipe:0',...resize,...encoder,'-f','image2pipe','pipe:1'],pixels);
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}"><image x="${x}" y="${y}" width="${width}" height="${height}" preserveAspectRatio="none" href="data:image/${format};base64,${bitmap.toString('base64')}"/></svg>`;
    };
    fs.writeFileSync(path.join(output,slug+'-'+size+'.svg'),render('0 0 1024 1536'));
    if(size==='medium') fs.writeFileSync(path.join(output,slug+'-thumbnail.svg'),render(cutout.thumbnail,true));
  }
}
for (const size of Object.keys(fits)) {
  execFileSync(process.env.BUILD_A_FIT_PYTHON || 'python', [path.join(__dirname,'refine_curated.py'),
    path.join(output,'brown-striped-crochet-top-'+size+'.svg'),path.join(output,'..','tube-base-'+size+'.webp')]);
}
catalog.find(p=>p.slug==='brown-striped-crochet-top').artVersion='numbered-3';
catalog.push(...require('./fit-continuation-tops')(refs, output, ffmpeg));
fs.writeFileSync(path.join(root,'character-concepts/temu-tops/catalog.json'), JSON.stringify(catalog,null,2));
const registration = `// Curated tops from local user-supplied references. Never resolve affiliate URLs.\nconst curatedTemuTops = ${JSON.stringify(catalog,null,2)};\nfor (const piece of curatedTemuTops) {\n  const sprites = {};\n  for (const [size,key] of [['small','S'],['medium','M'],['large','L']]) {\n    const sprite = piece.id+'-'+size; sprites[key]=sprite;\n    avatarAssets[sprite]={src:dressUpAvatarPath+'temu-tops/'+piece.slug+'-'+size+'.svg'};\n  }\n  avatarAssets[piece.id]={...piece,category:'clothing',slot:'top',layer:'clothing',closetCategory:'tops',bodySizes:['S','M','L'],sprites,thumbnail:dressUpAvatarPath+'temu-tops/'+piece.slug+'-thumbnail.svg?v=10'};\n}\n`;
const rasterRegistration = registration
  .replace('// Curated tops from local user-supplied references. Never resolve affiliate URLs.\n', `// Curated tops from local user-supplied references. Never resolve affiliate URLs.\nconst curatedTopPaintedCutouts = ${JSON.stringify(Object.keys(paintedCutouts))};\n`)
  .replace("    avatarAssets[sprite]={src:dressUpAvatarPath+'temu-tops/'+piece.slug+'-'+size+'.svg'};", "    const painted = curatedTopPaintedCutouts.includes(piece.slug);\n    avatarAssets[sprite] = painted\n      ? { src: dressUpAvatarPath+'temu-tops/'+piece.slug+'-'+size+'.svg?v=10' }\n      : { src:dressUpAvatarPath+'temu-tops/'+piece.slug+'-'+size+'.svg'+(piece.artVersion?'?v='+piece.artVersion:'') };");
fs.writeFileSync(path.join(root,'src/curated-tops.js'),rasterRegistration);
console.log(`Exported ${catalog.length} tops in three sizes with thumbnails. Affiliate URLs were read locally only.`);
