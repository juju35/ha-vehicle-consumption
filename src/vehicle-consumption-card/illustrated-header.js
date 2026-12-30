// ── Illustrated header ───────────────────────────────────────────────────────
// A 230 × 90 picture (x 200 to 430, the road at y 80 to 90) at the right of a 90 px banner, fading in after the title: the
// mountains, the vehicle beside the fuel pump (fuel, plug-in hybrid) or the charging station (electric), whose screen shows
// the tank / battery, and the tracking: the last months' consumption (bars, the current month coloured, the average dashed)
// and the last refuel or charge worked out (amount and cost). No ids in the picture: several cards on one page cannot clash
// (`uid` still tells the instances apart, for the tests and the styles).
import { vcCarImage } from "./catalogue.js";
import { vcEsc, vcFinite } from "./core.js";

export const VC_GRADE = { petrol: 'E10', e10: 'E10', sp95: 'E5', sp98: 'E5', diesel: 'B7', lpg: 'LPG', e85: 'E85' };

// Night picture: forced by illustration_theme, else Home Assistant's dark theme alone (a light theme keeps the day
// picture after sunset).
export const vcIsNight = (hass, config) => {
  const theme = config?.illustration_theme;
  if (theme === 'night') return true;
  if (theme === 'day') return false;
  return !!hass?.themes?.darkMode;
};

// The city car, seen from the side, its nose to the right: a paint and a path each, from back to front, in a frame of its
// own (x 53 to 490, wheels on y = 288). No gradient, no clip and no id: several pictures share a page safely.
const VC_CITY_CAR = [
  ["#0c1726", "M138 84L139 84 156 114Q217 111 269 113C304 114 313 126 369 158L374 159 376 161Q413 165 447 173Q468 177 476 190L485 202 488 213 487 218Q491 228 485 244L487 251 490 256 490 258 467 263 454 261C449 277 434 288 415 288Q392 288 382 273L369 269 366 265 338 265 333 266 185 265 162 265 159 270 146 274Q134 288 115 288C95 288 81 276 76 255L69 254Q56 246 54 239L52.5 213 62 206 63 187 61 186 63 181 72 170 82 156 94 147 99 147 114 132 127 123 108 125Q102 121 132 117L154 114Z"],
  ["#34ab4b", "M295 117 288.6 115.2 282.6 114.1 276.1 113.4 261.5 112.7 246.3 112.4 222.8 112.2 198.4 112.5 181.7 112.9 156 114 153.7 110 151.9 110 154 114 132 117Z"],
  ["#2aa349", "M305.4 121.1 299.9 118.7 294.3 116.8 291.5 116 139.3 116 124.2 118.1 115.2 119.9 109.5 121.6 108.3 122.1 107.3 123 309.4 123Z"],
  ["#209a47", "M320.3 129 307.3 122 108.6 122 107.5 122.7 107.1 123.3 107 123.9 107.3 124.4 108 125 127 123 118.3 129Z"],
  ["#169245", "M330.4 135 318.6 128 119.8 128 114 132 111 135Z"],
  ["#159444", "M340.3 141 328.7 134 112 134 105 141Z"],
  ["#199a43", "M350.2 147 338.6 140 106 140 99 147Z"],
  ["#1c9f43", "M360.4 153 348.5 146 100 146 99 147 94 147 86 153Z"],
  ["#1fa542", "M369 158 358.6 152 87.3 152 82 156 79.9 159 374 159Z"],
  ["#2baf45", "M406.1 165 386.5 162.2 376 161 374 159 369 158 80.6 158 75.6 165Z"],
  ["#41be4b", "M438.1 171 417.3 166.9 399.5 164 76.3 164 71.2 171Z"],
  ["#55cd51", "M457.9 176 452.7 174.3 449.9 173.6 433.5 170 72 170 66.3 177 460.3 177Z"],
  ["#3fc24b", "M470 183 466.8 180.5 462.6 178.1 457.9 176 67.1 176 63 181 62.2 183Z"],
  ["#28b745", "M475.3 189 472 184.8 468.8 182 62.6 182 61 186 63 187 62.9 189Z"],
  ["#18ad41", "M479.8 195 474.6 188 62.9 188 62.6 195Z"],
  ["#16a841", "M479 194 62.6 194 62.3 201 484.2 201Z"],
  ["#14a340", "M485 202 483.5 200 62.3 200 62 206 60.6 207 486.4 207Z"],
  ["#139e40", "M486.1 206 62 206 52.9 212.7 52.9 213 488 213Z"],
  ["#119940", "M487 218 488 213 487.7 212 53.9 212 52.9 212.7 53.1 219 487.4 219Z"],
  ["#0f9440", "M53.2 225 488.5 225 487.9 221 487 218 53 218Z"],
  ["#0e8f3f", "M53.5 231 488.3 231 488.6 225.9 488.4 224 53.2 224Z"],
  ["#0c8a3f", "M53.9 237 487.2 237 488 233.3 488.4 230 53.5 230Z"],
  ["#0a853f", "M54 239 54.8 241 56 243 485.4 243 487.5 236 53.8 236Z"],
  ["#09803f", "M55.4 242 57.7 245.2 61.8 249 486.4 249 485 244 485.7 242Z"],
  ["#077b3e", "M60.6 248 65.5 251.7 69 254 76 255 162.1 255 193 253 304.3 255 489.4 255 487 251 486.1 248Z"],
  ["#05763e", "M76 255 77.6 260.5 177.6 254 69 254ZM360 256 485.9 258.9 490 258 490 256 488.8 254 248.7 254Z"],
  ["None", "M77.6 260.5 84.9 260 77.4 260Z"],
  ["#112334", "M155 117 159 117 157.2 113.9 156 114 139 84 138 84 154 114 153.4 114.1Z"],
  ["#112134", "M117.5 124 127 123 125.6 124 126 124 102 144 99 147 98.4 147 90 154 116 156 151 126 292 130 297 131.2 303.3 133.5 315.5 139.2 330.8 147.7 342.7 154.7 356 163 369 162 318 130 314.9 128.2 308.5 125 302.2 122.4 299 121.2 292.5 119.4 286.1 118.1 282.8 117.6 276.3 117.1 241.6 116.2 212.6 115.9 185.9 116.3 161.7 117.3 139.7 118.9 120.2 121.2 107.1 123.3 107 123.9 107.1 124Z"],
  ["#a2e779", "M124.7 119.4 135 118.3 145.7 117.3 168.1 115.8 191.9 114.8 204.3 114.5 230.3 114.3 257.7 114.6 275.9 115.1 279.7 115.3 287.1 116.1 290.7 116.8 297.5 118.5 300.7 119.5 303.9 120.7 307 122.1 310 123.5 312.9 125.1 315.7 126.9 318.5 128.9 370.5 160.9 371.5 159.1 370 158.2 369 158 357.7 151.4 323.7 131 317.2 127.2 311.1 123.9 305.4 121.1 299.9 118.7 294.3 116.8 288.6 115.2 282.6 114.1 276.1 113.4 269 113 257.8 112.6 243.9 112.4 217.1 112.3 204.3 112.5 179.7 113.3 156.5 114.5 141.4 115.7 127.9 117.6 120.8 118.7 115.2 119.9 110.3 121.3Z"],
  ["#24434c", "M98 148L124 126 146 124 117 149Z"],
  ["#1c3149", "M124 159L126 153 148 128Q152 123 161 123L266 122Q289 122 306 132L355 164 331 166Z"],
  ["#0c1828", "M331 167 355.1 165 355.5 164.8 355.9 164.5 356 164 355.9 163.5 355.5 163.2 306.5 131.2 301.5 128.5 296.1 126.2 290.6 124.3 287.7 123.5 281.9 122.3 278.8 121.8 275.7 121.5 269.3 121.1 266 121 161 122 157.3 122.2 154.9 122.7 152.9 123.3 151 124.2 149.4 125.3 147.9 126.6 125.2 152.3 123.1 158.7 123 159.1 123.2 159.6 123.5 159.9 124 160ZM126.9 153.5 149.3 128 151.2 126.4 152.8 125.5 154.5 124.9 156.5 124.4 158.6 124.1 161 124 269.2 123.1 275.5 123.5 278.5 123.8 284.4 124.8 287.3 125.5 292.8 127.1 295.4 128 300.6 130.2 305.5 132.9 352 163.2 331 165 125.4 158Z"],
  ["#172238", "M126 157L148 130 150 158ZM212 123H240L247 162H218Z"],
  ["#668291", "M159 157L178 134H193L177 158ZM264 160L284 132 296 135 276 161Z", 0.43],
  ["#91d587", "M333 165.5 120 158.5 120 159.5 333 166.5Z"],
  ["#a3e672", "M79 171Q147 168 160 178L182 194Q186 186 203 188L365 195Q421 174 468 203Q452 183 422 181L327 176 115 170Z", 0.5],
  ["#cdf5ac", "M93.9 171.8 105.1 172.1 119.8 172.8 124.2 173.2 132 174.1 138.8 175.3 141.8 176 142.2 174 135.9 172.7 132.3 172.1 124.4 171.2 115.3 170.5 99.7 169.9 87.9 169.8 75 170 75 172ZM397.3 180.3 414.1 181.7 421.4 182.5 428.1 183.5 434.1 184.5 439.4 185.7 444 186.9 447.8 188.2 451 189.7 453.5 191.1 455.3 192.8 456.7 191.2 454.6 189.5 452 187.9 448.5 186.4 444.5 185 439.8 183.7 434.4 182.6 428.4 181.5 421.7 180.6 414.3 179.7 406.2 179 388 177.8 367 177 367 179 377.8 179.3Z"],
  ["#108643", "M160 253 161 221 148 202 140.8 198.5 133.8 195.7 127 193.6 120.3 192.2 113.9 191.5 107.6 191.5 101.5 192.2 95.6 193.7 89.9 195.8 84.3 198.6 79 202.2 73.8 206.4 68.8 211.4 64 217 64 250.7 67.4 253ZM468 255 468 226 450 203 442.9 199.2 436 196.2 429.2 194 422.6 192.5 416.1 191.7 409.7 191.7 403.5 192.5 397.4 194 391.5 196.3 385.7 199.3 380.1 203.1 374.6 207.7 369.2 212.9 364 219 364 255Z"],
  ["#115335", "M120.7 159 119.6 162.2 118.7 165.2 118 168.3 117.4 171.4 117.1 174.4 117 177.5 117.1 180.5 117.4 183.5 117.8 186.4 118.5 189.4 119.4 192.3 120.4 195.2 121.6 194.8 120.5 191.9 119.7 189.1 119.1 186.2 118.6 183.3 118.3 180.4 118.3 177.5 118.4 174.5 118.7 171.6 119.2 168.6 119.9 165.6 120.8 162.5 121.8 159.5 123.1 156.4 124.6 153.3 123.4 152.7 122 155.9ZM235.9 179.7 237.1 190 237.5 195.5 238.1 207.3 238.2 213.6 238.2 227 238 234.1 237.4 249 238.6 249 239.3 234.1 239.5 227 239.5 213.6 239.1 201.2 238.3 189.9 237.8 184.5 236.4 174.7 235.6 170.1 224.6 120.9 223.4 121.1 234.3 170.4ZM362.2 177.4 363.4 182.3 364.2 187.8 364.6 194 364.6 200.9 364.3 208.4 363.5 216.6 362.3 225.4 360.7 234.9 358.8 245.1 356.4 255.9 357.6 256.1 360 245.3 362 235.1 363.5 225.6 364.7 216.7 365.5 208.5 365.9 200.9 365.9 194 365.5 187.7 364.6 182.1 363.4 177.1 361.8 172.7 359.7 168.9 357.3 165.9 354.4 163.5 353.6 164.5 356.4 166.8 358.7 169.7 360.6 173.2Z"],
  ["#1c2a39", "M164 255L197 245 335 248 360 254 367 264H161Z"],
  ["#455166", "M174 255L196 249 336 252 352 256Z"],
  ["#1d2735", "M469 245 467.6 233 463.7 221.6 457.2 211.3 448.7 202.8 438.4 196.3 427 192.4 415 191 403 192.4 391.6 196.3 381.3 202.8 372.8 211.3 366.3 221.6 362.4 233 361 245 361 264 452.9 264 454 261 467 263 469 262.6ZM160.8 267 162 265 169 265 169 245 168.2 232.9 164.7 221.3 158.8 210.8 150.6 201.8 140.7 194.9 129.5 190.4 117.5 188.5 105.4 189.3 93.8 192.8 83.3 198.7 74.3 206.9 67.4 216.8 62.9 228 61 240 61 248.3 63.9 250.6 69 254 76 255 77.2 259.4 78.7 263.4 80.3 267Z"],
  ["#0d1523", "M464 248 462.8 237.1 459.1 226.7 453.3 217.4 445.6 209.7 436.3 203.9 425.9 200.2 415 199 404.1 200.2 393.7 203.9 384.4 209.7 376.7 217.4 370.9 226.7 367.2 237.1 366 248 366 264 452.9 264 454 261 464 262.5ZM159 270 162 265 164 265 164 248 162.8 237.1 159.1 226.7 153.3 217.4 145.6 209.7 136.3 203.9 125.9 200.2 115 199 104.1 200.2 93.7 203.9 84.4 209.7 76.7 217.4 70.9 226.7 67.2 237.1 66 248 66 252.1 69 254 76 255 77.2 259.4 78.7 263.4 80.4 267.2 82 270Z"],
  ["#75ce6d", "M376.5 207.8 381 203.7 385.9 200.2 391.2 197.4 397 195.2 403.2 193.7 409.8 192.9 416.9 192.7 424.5 193.2 432.5 194.4 440.9 196.2 449.8 198.7 450.2 197.3 441.3 194.8 432.8 192.9 424.7 191.7 417 191.2 409.8 191.4 402.9 192.2 396.5 193.8 390.6 196 385.1 198.9 380 202.6 375.4 206.8 371.3 211.8 367.6 217.4 364.3 223.7 365.7 224.3 368.9 218.1 372.5 212.7ZM165.2 224.6 163.4 219.6 161.1 215 158.5 210.8 155.4 207 152 203.7 148.2 200.8 143.9 198.3 139.3 196.2 134.3 194.6 128.9 193.4 123.1 192.6 117 192.3 117 193.7 123 194.1 128.7 194.9 133.9 196 138.8 197.6 143.2 199.6 147.3 202 151 204.8 154.3 208 157.3 211.7 159.8 215.7 162 220.2 163.8 225.1 165.2 230.4 166.3 236.1 167.7 235.9 166.7 230.1Z"],
  ["#151d2b", "M73 187 86 165 104 147 94 147 90 150 77 163 72 170 63 181 61 186 63 187 63 187.8Z"],
  ["#152234", "M458 181Q476 187 482 201L467 198Z"],
  ["#122230", "M475 243 485.2 244.8 485 244 487.1 237.4 488 233.3 488.5 229.5 488.5 224.2 487.9 221 487 218 487.2 217 475 217Z"],
  ["#f3faff", "M483 225 483 233 485 233 485 224 484.9 223.5 484.5 223.1 484 223 478 223 477.5 223.1 477.1 223.5 477 224 477 241 479 241 479 225Z"],
  ["#364451", "M478.3 260.5 490 258 490 256 487 251 472 251 464 260Z"],
  ["#0b6335", "M241 182Q255 175 271 183L267 187H246Z"],
  ["#71cd6e", "M265.8 183.3 266.3 182.8 266.5 182 266.3 181.2 265.8 180.7 265 180.5 247 180.5 246.2 180.7 245.7 181.2 245.5 182 245.7 182.8 246.2 183.3 247 183.5 265 183.5Z"],
  ["#102130", "M316 167L326 158Q317 145 330 147Q344 149 345 160L361 164 359 169 334 166Z"],
  ["#bcc8ce", "M323 154Q326 143 341 155Z"],
  ["#ef3a32", "M63 183L69 175 76 175 71 183ZM75 169L93 150H99L81 169Z"],
  ["#fff5cf", "M462 184L476 191 481 198 470 195Z"],
  ["#121c2c", "M75 248a40 40 0 1 0 80 0a40 40 0 1 0 -80 0ZM375 248a40 40 0 1 0 80 0a40 40 0 1 0 -80 0Z"],
  ["#354153", "M84 248a31 31 0 1 0 62 0a31 31 0 1 0 -62 0ZM384 248a31 31 0 1 0 62 0a31 31 0 1 0 -62 0Z"],
  ["#bcc8ce", "M85 248a30 30 0 1 0 60 0a30 30 0 1 0 -60 0ZM385 248a30 30 0 1 0 60 0a30 30 0 1 0 -60 0Z"],
  ["#101825", "M87 248a28 28 0 1 0 56 0a28 28 0 1 0 -56 0ZM387 248a28 28 0 1 0 56 0a28 28 0 1 0 -56 0Z"],
  ["#bcc8ce", "M114 219 116 219 117 230 113 230ZM125.2 220.8 127 221.6 123.7 232.1 120 230.6ZM134.8 226.8 136.2 228.2 129.1 236.7 126.3 233.9ZM141.4 236 142.2 237.8 132.4 243 130.9 239.3ZM144 247 144 249 133 250 133 246ZM142.2 258.2 141.4 260 130.9 256.7 132.4 253ZM136.2 267.8 134.8 269.2 126.3 262.1 129.1 259.3ZM127 274.4 125.2 275.2 120 265.4 123.7 263.9ZM116 277 114 277 113 266 117 266ZM104.8 275.2 103 274.4 106.3 263.9 110 265.4ZM95.2 269.2 93.8 267.8 100.9 259.3 103.7 262.1ZM88.6 260 87.8 258.2 97.6 253 99.1 256.7ZM86 249 86 247 97 246 97 250ZM87.8 237.8 88.6 236 99.1 239.3 97.6 243ZM93.8 228.2 95.2 226.8 103.7 233.9 100.9 236.7ZM103 221.6 104.8 220.8 110 230.6 106.3 232.1ZM414 219 416 219 417 230 413 230ZM425.2 220.8 427 221.6 423.7 232.1 420 230.6ZM434.8 226.8 436.2 228.2 429.1 236.7 426.3 233.9ZM441.4 236 442.2 237.8 432.4 243 430.9 239.3ZM444 247 444 249 433 250 433 246ZM442.2 258.2 441.4 260 430.9 256.7 432.4 253ZM436.2 267.8 434.8 269.2 426.3 262.1 429.1 259.3ZM427 274.4 425.2 275.2 420 265.4 423.7 263.9ZM416 277 414 277 413 266 417 266ZM404.8 275.2 403 274.4 406.3 263.9 410 265.4ZM395.2 269.2 393.8 267.8 400.9 259.3 403.7 262.1ZM388.6 260 387.8 258.2 397.6 253 399.1 256.7ZM386 249 386 247 397 246 397 250ZM387.8 237.8 388.6 236 399.1 239.3 397.6 243ZM393.8 228.2 395.2 226.8 403.7 233.9 400.9 236.7ZM403 221.6 404.8 220.8 410 230.6 406.3 232.1Z"],
  ["#404e5b", "M95.5 248a19.5 19.5 0 1 0 39 0a19.5 19.5 0 1 0 -39 0ZM395.5 248a19.5 19.5 0 1 0 39 0a19.5 19.5 0 1 0 -39 0Z"],
  ["#bcc8ce", "M96.5 248a18.5 18.5 0 1 0 37 0a18.5 18.5 0 1 0 -37 0ZM396.5 248a18.5 18.5 0 1 0 37 0a18.5 18.5 0 1 0 -37 0Z"],
  ["#172333", "M104 248a11 11 0 1 0 22 0a11 11 0 1 0 -22 0ZM404 248a11 11 0 1 0 22 0a11 11 0 1 0 -22 0Z"],
  ["#a2afb7", "M107 248a8 8 0 1 0 16 0a8 8 0 1 0 -16 0ZM407 248a8 8 0 1 0 16 0a8 8 0 1 0 -16 0Z"],
  ["#132030", "M110 248a5 5 0 1 0 10 0a5 5 0 1 0 -10 0ZM410 248a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z"],
  ["#ffffff", "M115 244l2 4-2 4-2-4ZM115 245.8l-1.1 2.2 1.1 2.2 1.1-2.2ZM415 244l2 4-2 4-2-4ZM415 245.8l-1.1 2.2 1.1 2.2 1.1-2.2Z"],
];
// A green of the bodywork in another colour, as light or as dark; the glass, the wheels and the lights keep theirs.
const vcRepaint = (hex, paint) => {
  const rgb = (h) => [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16));
  const [r, g, b] = rgb(hex);
  if (g <= r || g <= b * 1.15) return hex;
  const light = (Math.max(r, g, b) + Math.min(r, g, b)) / 510;
  const share = light > 0.39 ? (light - 0.39) / 0.61 : (0.39 - light) / 0.39;
  return `#${rgb(paint).map((v) => Math.round(v + ((light > 0.39 ? 255 : 0) - v) * share).toString(16).padStart(2, "0")).join("")}`;
};
const vcDim = (hex) => `#${[1, 3, 5].map((i) => Math.round(Number.parseInt(hex.slice(i, i + 2), 16) * 0.72).toString(16).padStart(2, "0")).join("")}`;
// The car, its rear bumper at `x`, `w` wide, its wheels on `y`; `paint`: another colour than its green.
const vcCityCar = (x, y, w, { paint, night } = {}) => {
  const k = w / 437;
  const colour = (fill) => {
    const own = paint ? vcRepaint(fill, paint) : fill;
    return night ? vcDim(own) : own;
  };
  const parts = VC_CITY_CAR.map(([fill, d, opacity]) => `<path d="${d}" fill="${colour(fill)}"${opacity ? ` opacity="${opacity}"` : ""}/>`);
  return `<g transform="translate(${(x - 53 * k).toFixed(2)} ${(y - 288 * k).toFixed(2)}) scale(${k.toFixed(4)} ${k.toFixed(4)})">${parts.join("")}</g>`;
};

// The vehicle, from its rear bumper at (0, 0): green (electric), blue (fuel) or red (plug-in hybrid).
const VC_PAINTS = { ev: undefined, fuel: "#3079b7", hybrid: "#c54b3d" };
const vcVehicle = (kind, night, own) =>
  `<ellipse cx="52" cy="0" rx="54" ry="2.4" fill="#000" opacity=".28"/>${vcCarImage({ ...own, night }, 53, 0, 119) ?? vcCityCar(-1, 0, 108, { paint: VC_PAINTS[kind], night })}`;

// `own` = { car, paint, redraw }: a car of the catalogue instead of the one drawn here.
// The scene: `s` = { ev, hybrid, bars: [number|null] (oldest first), avg, unit, calc, screen, grade, level }.
export function vcSceneSvg(s, night, own) {
  const k = (day, dark) => (night ? dark : day);
  const vals = s.bars.filter((v) => v != null);
  // The range holds the average too, so its dashed line sits among the bars.
  const span = vcFinite(s.avg) ? [...vals, Number(s.avg)] : vals;
  const mx = vals.length ? Math.max(...span) : 1;
  const mn = vals.length ? Math.min(...span) * 0.85 : 0;
  const h = (v) => 7 + ((v - mn) / (mx - mn || 1)) * 20;
  const last = s.bars.length - 1;
  const bars = s.bars
    .map((v, i) => {
      const bh = v == null ? 3 : h(v);
      const cls = v == null ? 'vc-stub' : i === last ? 'vc-bar vc-now' : 'vc-bar';
      return `<rect class="${cls}" style="--i:${i}" x="${(306 + i * 7).toFixed(0)}" y="${(46 - bh).toFixed(1)}" width="5" height="${bh.toFixed(1)}" rx="1"/>`;
    })
    .join('');
  const avg = vcFinite(s.avg) && vals.length ? `<path class="vc-avg" d="M305 ${(46 - h(Number(s.avg))).toFixed(1)} h50"/>` : '';
  const chart = `<g class="vc-hist"><rect class="vc-box" x="302" y="6" width="56" height="43" rx="4"/>${bars}${avg}<text class="vc-unit" x="306" y="13.5">${vcEsc(s.unit)}</text></g>`;
  // The calculation: a pill centred under the chart, as wide as its text.
  const long = String(s.calc || '').length > 15;
  const cw = Math.min(70, Math.max(40, String(s.calc || '').length * (long ? 3.7 : 4.1) + 8));
  const calc = s.calc
    ? `<g class="vc-calc${long ? ' long' : ''}" transform="translate(330 59)"><rect class="vc-cbox" x="${(-cw / 2).toFixed(1)}" y="-7" width="${cw.toFixed(1)}" height="14" rx="4"/><text class="vc-ctxt" y="2.6">${vcEsc(s.calc)}</text></g>`
    : '';
  // The charging station: white with a coloured cap, its bolt in the middle; the pump: coloured, its grade on a label.
  const pump = s.ev
    ? `<g class="vc-pump"><rect x="364" y="16" width="30" height="64" fill="${k("#eaeff3", "#95a0af")}" rx="6" stroke="#9fb0bf" stroke-width=".9"/><path class="vc-body" d="M364 23V21q0 -5 6 -5h18q6 0 6 5v2Z"/><rect class="vc-screen" x="367.5" y="26" width="23" height="14" rx="2"/><text class="vc-cnt" x="379" y="36">${vcEsc(s.screen)}</text><circle class="vc-panel" cx="379" cy="53" r="8.5"/><g transform="translate(379 53)"><path class="vc-bolt" d="M1.4 -6l-5.2 6.900h3.400l-1.3 5.100l5.7 -7.300h-3.600Z"/></g><rect x="360" y="77" width="38" height="3" fill="#59636f" rx="1"/><rect x="393" y="44" width="6" height="10" fill="#24303d" rx="2"/></g>`
    : `<g class="vc-pump"><rect class="vc-body" x="364" y="14" width="30" height="66" rx="3"/><path d="M364 17q0 -3 3 -3h24q3 0 3 3Z" fill="#fff" opacity=".35"/><rect class="vc-screen" x="367" y="19" width="24" height="14" rx="1"/><text class="vc-cnt" x="379" y="29">${vcEsc(s.screen)}</text><rect class="vc-panel" x="370" y="38" width="18" height="10" rx="1"/><text class="vc-grade" x="379" y="45.5">${vcEsc(s.grade)}</text><rect x="360" y="77" width="38" height="3" fill="#59636f" rx="1"/><path d="M394 30q9 0 9 10v18q0 6 -5 6" class="vc-hose" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="394" y="24" width="5" height="11" fill="#24303d" rx="1"/>${s.hybrid ? `<g class="vc-plug" transform="translate(379 62)"><circle r="7"/><path d="M1.2 -5.200l-4.5 6h3l-1.1 4.500l4.9 -6.400h-3.200Z"/></g>` : ''}</g>`;
  // The vehicle: parked at the pump, or going by on the road while driving; none when it is not available. An electric one
  // is plugged in while parked.
  const drive = s.level === 'drive';
  const kind = s.ev ? 'ev' : s.hybrid ? 'hybrid' : 'fuel';
  const car =
    s.level === 'na'
      ? ''
      : `<g class="${drive ? 'vc-car' : 'vc-parked'}">${drive ? `<path d="M212 60h-14M208 68h-20M212 76h-12" stroke="${k("#fff", "#c9d6f0")}" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>` : ''}<g transform="translate(217 84.5) scale(.88)">${vcVehicle(kind, night, own)}</g></g>`;
  const lead = s.ev ? (drive || s.level === 'na' ? `<path class="vc-hose" d="M396 52q8 12 1 24" fill="none"/>` : `<path class="vc-hose" d="M364 60Q340 92 309 72" fill="none"/><circle cx="307" cy="71" r="2.6" fill="#7ff0a8"/>`) : '';
  return `<svg class="vc-scene" viewBox="200 0 230 90" preserveAspectRatio="xMaxYMax slice" aria-hidden="true" focusable="false">
    ${night ? '<g fill="#fff" opacity=".8"><circle cx="208" cy="22" r=".7"/><circle cx="222" cy="6" r=".6"/><circle cx="292" cy="6" r=".7"/><circle cx="412" cy="8" r=".6"/><circle cx="424" cy="24" r=".7"/></g>' : ''}${night ? `<circle cx="238" cy="16" r="19.5" fill="${k("#ffdf70", "#dfe8ff")}" opacity="${k("0.26", "0.14")}"/><circle cx="238" cy="16" r="6.5" fill="#f1ecd2"/><g fill="#d6cfae" opacity=".8"><circle cx="236" cy="14.5" r="1.56"/><circle cx="240.2" cy="17.4" r="1.95"/><circle cx="237.4" cy="19.4" r="0.97"/></g>` : `<circle cx="238" cy="16" r="22.5" fill="${k("#ffdf70", "#dfe8ff")}" opacity="${k("0.26", "0.14")}"/><circle cx="238" cy="16" r="7.5" fill="#ffb400"/>`}<g transform="translate(268 18) scale(0.75)"><g fill="${k("#e7f0f9", "#485c7e")}"><circle cx="-17" cy="0" r="7.5"/><circle cx="-8" cy="-7" r="9.5"/><circle cx="5" cy="-10" r="12"/><circle cx="17" cy="-3" r="9"/><circle cx="25" cy="2" r="5.6"/><rect x="-25" y="-2" width="56" height="9.6" rx="4.8"/></g><path d="M-15 -6a9 9 0 0 1 9 -7M-1 -17a11 11 0 0 1 9 -2.4" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none" opacity="${k("1", "0.22")}"/><path d="M-7 3a7 7 0 0 1 9 -5M9 4a8 8 0 0 1 9 -6" stroke="${k("#b7cfe6", "#2c3c5b")}" stroke-width="1.5" stroke-linecap="round" fill="none" opacity=".75"/></g><g transform="translate(372 13) scale(0.6)"><g fill="${k("#e7f0f9", "#485c7e")}"><circle cx="-17" cy="0" r="7.5"/><circle cx="-8" cy="-7" r="9.5"/><circle cx="5" cy="-10" r="12"/><circle cx="17" cy="-3" r="9"/><circle cx="25" cy="2" r="5.6"/><rect x="-25" y="-2" width="56" height="9.6" rx="4.8"/></g><path d="M-15 -6a9 9 0 0 1 9 -7M-1 -17a11 11 0 0 1 9 -2.4" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none" opacity="${k("1", "0.22")}"/><path d="M-7 3a7 7 0 0 1 9 -5M9 4a8 8 0 0 1 9 -6" stroke="${k("#b7cfe6", "#2c3c5b")}" stroke-width="1.5" stroke-linecap="round" fill="none" opacity=".75"/></g><path d="M200 62L246 26L270 46L304 14L344 50L372 28L430 60V80H200Z" fill="${k("#a9bfd6", "#2b3f5e")}"/><path d="M304 14L292 25l7 3l5 -4l6 5l5 -4ZM246 26l-7 6l6 1l4 -2l5 2Z" fill="${k("#fff", "#aebcd0")}"/><path d="M200 59Q230 57 250 60T430 52V80H200Z" fill="${k("#a5d98a", "#23503f")}"/><g transform="translate(224 72) scale(0.62)"><path d="M0 -40L9 -24H5L12 -14H7L14 -4H-14L-7 -14H-12L-5 -24H-9Z" fill="${k("#4f9d62", "#2a5a48")}"/><path d="M0 -40L9 -24H5L12 -14H7L14 -4H0Z" fill="${k("#357a4b", "#1f4637")}"/></g><g transform="translate(236 72) scale(0.75)"><path d="M0 -40L9 -24H5L12 -14H7L14 -4H-14L-7 -14H-12L-5 -24H-9Z" fill="${k("#4f9d62", "#2a5a48")}"/><path d="M0 -40L9 -24H5L12 -14H7L14 -4H0Z" fill="${k("#357a4b", "#1f4637")}"/></g><g transform="translate(350 72) scale(0.6)"><path d="M0 -40L9 -24H5L12 -14H7L14 -4H-14L-7 -14H-12L-5 -24H-9Z" fill="${k("#4f9d62", "#2a5a48")}"/><path d="M0 -40L9 -24H5L12 -14H7L14 -4H0Z" fill="${k("#357a4b", "#1f4637")}"/></g><g transform="translate(362 72) scale(0.75)"><path d="M0 -40L9 -24H5L12 -14H7L14 -4H-14L-7 -14H-12L-5 -24H-9Z" fill="${k("#4f9d62", "#2a5a48")}"/><path d="M0 -40L9 -24H5L12 -14H7L14 -4H0Z" fill="${k("#357a4b", "#1f4637")}"/></g><path d="M336 58Q316 62 330 66T300 80H344Q352 72 344 67T340 58Z" fill="${k("#8b949e", "#4a525c")}"/><path d="M337 60Q325 63 336 67T322 79" stroke="#fff" stroke-width="1.1" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="3 3"/>
    ${car}${lead}${chart}${calc}${pump}</svg>`;
}

// The picture fades in right of the header's text, whatever its length and the card's width: --sf0 and --sf1 are where
// the fade starts and ends in the picture. `limit`: the share of the picture the text may cover at most.
export const fitScene = (root, text, limit) => {
  const banner = root?.querySelector?.(".banner");
  const box = banner?.querySelector?.(".vc-scene")?.getBoundingClientRect?.();
  if (!box?.width || !banner.style?.setProperty) return;
  let end = 0;
  for (const n of banner.querySelectorAll(text)) {
    const range = document.createRange();
    range.selectNodeContents(n);
    end = Math.max(end, Math.min(n.getBoundingClientRect().right, range.getBoundingClientRect().right));
  }
  const from = Math.round(Math.min(Math.max(end - box.left - 4, 0), box.width * limit));
  banner.style.setProperty("--sf0", `${from}px`);
  banner.style.setProperty("--sf1", `${from + Math.round(box.width * 0.15)}px`);
};

// The banner's styles: sky (day / night), title on its left, the scene at its right, the road strip under it all.
export const VC_BANNER_STYLE = `
      .banner { position: relative; height: 90px; margin: -12px -12px 0; overflow: hidden; --vc-g: 10px;
                --vc-scene-w: min(200px, 62%); --sky-text: #0d2a45; --sky-muted: #3b5b78;
                background: linear-gradient(#e3f2fd, #9fd0f5); }
      .banner.night { --sky-text: #fff; --sky-muted: rgba(255,255,255,.78);
                      background: linear-gradient(#14233f, #294468); }
      .banner .head { position: absolute; z-index: 1; left: 0; top: 0; bottom: var(--vc-g); right: calc(var(--vc-scene-w) + var(--vc-sr, 0px));
                      padding: 8px 8px 8px 14px; box-sizing: border-box; min-width: 0; color: var(--sky-text); }
      .banner .badge { position: relative; background: rgba(255,255,255,.62); box-shadow: inset 0 0 0 1px rgba(13,42,69,.12); }
      .banner.night .badge { background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.14);
                             color: color-mix(in srgb, var(--c) 72%, #fff); }
      .htxt { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
      /* The pill in the level's colour on a frosted tint (where it goes: the rule in the card's styles, _fitPill). */
      .banner .title { color: var(--sky-text); }
      /* The title keeps about four characters even where the picture leaves almost no room (mini card, 2 buttons). */
      .banner .titles .trow > .title { min-width: 4ch; }
      .banner .pill { display: inline-flex; align-items: center; gap: 4px; max-width: 51%; line-height: 16px; box-sizing: border-box; border-radius: 12px;
                      background: color-mix(in srgb, var(--c) 18%, rgba(255,255,255,.78)); color: color-mix(in srgb, var(--c) 45%, #0d2a45); }
      .banner.night .pill { background: color-mix(in srgb, var(--c) 30%, rgba(8,18,38,.55)); color: color-mix(in srgb, var(--c) 35%, #ffffff); }
      .banner .pdot { display: block; width: 7px; height: 7px; flex: none; }
      .banner .ptxt { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
      .banner .titles.below { gap: 0; }
      .hsub { font-size: 13px; color: var(--sky-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
              font-variant-numeric: tabular-nums; }
      /* The header buttons (log a refuel, the mini card's expand / collapse) on one line at the banner's top right
         corner: 24 px frosted round buttons, 4 px apart, the scene moved left of them (--vc-sr). */
      .hbtns { position: absolute; z-index: 2; top: 5px; right: 5px; display: flex; gap: 4px; }
      .hbtns .icon-btn, .hbtns .zoom { margin: 0; width: 24px; height: 24px; color: #33506b; background: rgba(255,255,255,.55);
                                       box-shadow: inset 0 0 0 1px rgba(255,255,255,.7); backdrop-filter: blur(4px); }
      .hbtns .icon-btn ha-icon, .hbtns .zoom ha-icon { --mdc-icon-size: 16px; }
      .hbtns .icon-btn:hover, .hbtns .zoom:hover { background: rgba(255,255,255,.75); color: #33506b; }
      .banner.night .hbtns .icon-btn, .banner.night .hbtns .zoom { color: #fff; background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.2); }
      .banner.night .hbtns .icon-btn:hover, .banner.night .hbtns .zoom:hover { background: rgba(255,255,255,.22); color: #fff; }
      .vc-road { position: absolute; left: 0; right: 0; bottom: 0; height: var(--vc-g); background: #858c94; box-shadow: inset 0 1px 0 #6f767d; }
      .vc-road::after { content: ""; position: absolute; left: 0; right: 0; top: calc(50% - .8px); height: 1.6px;
                        background: repeating-linear-gradient(90deg, rgba(255,255,255,.85) 0 9px, transparent 9px 18px); }
      .night .vc-road { background: #2c323b; box-shadow: inset 0 1px 0 #3a414b; }
      .night .vc-road::after { background: repeating-linear-gradient(90deg, rgba(255,255,255,.4) 0 9px, transparent 9px 18px); }
      /* --vc-scene-w is the width the text leaves the picture, which fades in after it (--sf0, --sf1: see fitScene). */
      .vc-scene { position: absolute; right: var(--vc-sr, 0px); bottom: 0; height: 90px; width: 230px; overflow: hidden;
                  -webkit-mask-image: linear-gradient(90deg, transparent var(--sf0, 0px), #000 var(--sf1, 34px), #000 calc(100% - var(--sf2, 0px)), transparent); mask-image: linear-gradient(90deg, transparent var(--sf0, 0px), #000 var(--sf1, 34px), #000 calc(100% - var(--sf2, 0px)), transparent); }
      .banner:has(.hbtns) .vc-scene { --sf2: 14px; }
      .vc-scene text { font-family: Roboto, system-ui, sans-serif; }
      .vc-box { fill: #fff; stroke: #dbe2ea; stroke-width: 1; } .night .vc-box { fill: #2a3446; stroke: #3a4456; }
      .vc-unit { font-size: 5.5px; font-weight: 500; fill: #5c6470; } .night .vc-unit { fill: #a0a6ae; }
      .vc-bar { fill: #c9d2de; transform-box: fill-box; transform-origin: 50% 100%; } .night .vc-bar { fill: #4a5568; }
      .vc-stub { fill: #e3e8ee; } .night .vc-stub { fill: #343e50; }
      .banner { --vc-k: #f58220; } .banner.k-ev { --vc-k: #43a047; } .banner.lvl-na { --vc-k: #9aa1a9; }
      .vc-bar.vc-now, .night .vc-bar.vc-now { fill: var(--vc-k); }
      .vc-avg { fill: none; stroke: var(--vc-k); stroke-width: 1; stroke-dasharray: 2 2; }
      .vc-cbox { fill: #fff; stroke: var(--vc-k); stroke-width: 1.3; } .night .vc-cbox { fill: #2a3446; }
      .vc-calc.long .vc-ctxt { font-size: 6.6px; } .vc-ctxt { font-size: 7.5px; font-weight: 700; text-anchor: middle; fill: color-mix(in srgb, var(--vc-k) 80%, #000); }
      .night .vc-ctxt { fill: color-mix(in srgb, var(--vc-k) 75%, #fff); }
      .vc-body { fill: var(--vc-k); }
      .vc-screen { fill: #101418; }
      .vc-cnt { font-size: 8px; font-weight: 700; text-anchor: middle; fill: #ffd65a; }
      .lvl-warn .vc-cnt { fill: #ffb020; animation: vc-blink 1.2s steps(2) infinite; }
      .vc-panel { fill: #fff; opacity: .9; } .night .vc-panel { fill: #e6e9ee; }
      .vc-grade { font-size: 6.5px; font-weight: 700; text-anchor: middle; fill: var(--vc-k); }
      .vc-bolt { fill: var(--vc-k); }
      .k-ev .vc-bolt { animation: vc-glow 2s ease-in-out infinite; }
      .vc-plug circle { fill: #43a047; stroke: #fff; stroke-width: .8; } .vc-plug path { fill: #fff; }
      .vc-hose { fill: none; stroke: #24303d; stroke-width: 2.6; stroke-linecap: round; } .night .vc-hose { stroke: #0f1620; }
      .vc-car { animation: vc-drive 7s linear infinite; }
      .vc-bar { animation: vc-bars 6s ease-out infinite; animation-delay: calc(var(--i, 0) * 100ms); }
      /* Narrow card (the mini card in a phone's section): only the pump or the charging station beside the title. */
      @container (max-width: 340px) {
        .banner { --vc-scene-w: 66px; }
        .vc-hist, .vc-calc { display: none; }
      }
      @keyframes vc-drive { from { transform: translateX(-140px); } to { transform: translateX(230px); } }
      @keyframes vc-bars { 0% { transform: scaleY(.1); } 30%, 100% { transform: scaleY(1); } }
      @keyframes vc-blink { 50% { opacity: .25; } }
      @keyframes vc-glow { 50% { opacity: .45; } }
      @media (prefers-reduced-motion: reduce) {
        .vc-car, .vc-bar, .vc-cnt, .vc-bolt { animation: none !important; }
      }
`;

// Patches `cur` in place to the markup `html`: kept nodes keep their size, their running animations and the focus,
// so a state update does not make the card jump (a stylesheet, a chart or a scene created again can leave the card
// without its height for a frame, and the sections grid reflows). Children are matched by `data-section`, else by
// position. A custom element with no markup inside (ha-icon) draws itself: it is kept as it is while its markup stays
// the same, and replaced by the new one when that changes.
export function vcPatchAttrs(cur, next) {
  for (const { name } of [...cur.attributes]) if (!next.hasAttribute(name)) cur.removeAttribute(name);
  for (const { name, value } of next.attributes) if (cur.getAttribute(name) !== value) cur.setAttribute(name, value);
  // A field typed in no longer follows its value attribute: it gets the value of the new markup.
  if (cur.localName === 'input' && cur.value !== (next.getAttribute('value') ?? '')) cur.value = next.getAttribute('value') ?? '';
}
export function vcKey(n) {
  return n?.nodeType === 1 ? n.getAttribute('data-section') : null;
}
export function vcLeaf(n) {
  return n.nodeType === 1 && n.localName.includes('-') && !n.childNodes.length;
}
export function vcSig(n) {
  return [...n.attributes].map((a) => `${a.name}=${a.value}`).join(' ');
}
export function vcMark(n) {
  if (n.nodeType !== 1) return;
  if (vcLeaf(n)) n._morphSig = vcSig(n);
  else for (const c of n.childNodes) vcMark(c);
}
export function vcPatchChildren(cur, next) {
  const old = [...cur.childNodes];
  const fresh = [...next.childNodes];
  const byKey = new Map();
  for (const o of old) {
    const k = vcKey(o);
    if (k !== null && !byKey.has(k)) byKey.set(k, o);
  }
  const used = new Set();
  fresh.forEach((n, i) => {
    const k = vcKey(n);
    let o = k !== null ? byKey.get(k) : old[i];
    if (!o || o.nodeType !== n.nodeType || o.nodeName !== n.nodeName || used.has(o) || (k === null && vcKey(o) !== null)) o = null;
    const ref = cur.childNodes[i] ?? null;
    if (o && vcLeaf(n) && o._morphSig !== vcSig(n)) o = null;
    if (!o) {
      vcMark(n);
      cur.insertBefore(n, ref);
      return;
    }
    used.add(o);
    if (o !== ref) cur.insertBefore(o, ref);
    if (n.nodeType === 1) {
      if (vcLeaf(n)) return;
      vcPatchAttrs(o, n);
      vcPatchChildren(o, n);
    } else if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue;
  });
  while (cur.childNodes.length > fresh.length) cur.removeChild(cur.lastChild);
}
export function vcMorph(cur, html) {
  // Not a DOM node (a stand-in in the unit tests): written as a whole.
  if (!cur.childNodes) {
    cur.innerHTML = html;
    return;
  }
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  vcPatchChildren(cur, tpl.content);
}
