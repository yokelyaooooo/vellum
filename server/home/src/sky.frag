precision highp float;
varying vec2 screen;
uniform sampler2D eclipse;
uniform sampler2D aurora;
uniform sampler2D orbit;
uniform float tall;
uniform float span;
uniform float clock;
uniform float blend;

vec3 corona(vec2 uv, vec2 p) {
  float radius = mix(.464, .368, tall);
  vec2 limb = p - vec2(0., radius + mix(.124, .165, tall));
  float theta = atan(limb.x, -limb.y);
  float d = length(limb) - radius;
  float filament = sin(theta * 17. - clock * .8 + 1.6 * sin(39. * d + clock));
  float live = smoothstep(.0004, .018, d) * exp(-8. * max(d, 0.));
  // Only the plasma moves. The edge of the occluding body stays perfectly sharp.
  vec2 warp = live * .004 * vec2(filament, sin(33. * theta + d * 20. + clock * .81));
  vec3 col = texture2D(eclipse, uv + warp).rgb;
  col *= 1. + live * .125 * filament;
  float azimuth = mix(.60, .37, tall) + .013 * sin(.53 * clock);
  vec2 ray = limb - vec2(sin(azimuth), -cos(azimuth)) * radius;
  float pulse = .65 + .2 * sin(clock * 1.62) + .15 * sin(clock * 2.56);
  float diamond = exp(-length(ray) * 16.) + exp(-abs(ray.y) * 780. - abs(ray.x) * 6.);
  return col + vec3(.24, .16, .09) * diamond * pulse;
}

vec3 curtain(vec2 uv, vec2 p) {
  float wave = sin(6. * p.x + .49 * clock) + .52 * sin(19. * p.x - clock * .41);
  float strength = 1. - smoothstep(.43, .68, p.y);
  vec2 wind = vec2(.009 * sin(13. * p.y + wave + .47 * clock), .019 * wave);
  vec3 col = texture2D(aurora, uv + strength * wind).rgb;
  float light = .11 * sin(p.x * 53. + wave * 3. + clock) + .13 * cos(4. * wave + .7 * clock);
  return col * (1. + strength * light);
}

vec3 rings(vec2 uv, vec2 p) {
  float lat = dot(p, vec2(.517, .856));
  vec3 col = texture2D(orbit, uv).rgb;
  float dust = .48 + .52 * sin(lat * 630. + p.x * 13. - clock * .85);
  col += .067 * vec3(1., .79, .62) * dust * smoothstep(.53, .89, col.r);
  return col + vec3(.29, .14, .04) * exp(-15. * length(p - vec2(.132, .626))) * (.8 + .2 * sin(clock));
}

void main() {
  vec2 p = vec2((screen.x - .5) * span, screen.y);
  // Let light sweep up from the pass instead of double-exposing two suns.
  float phase = fract(blend);
  float speed = 4. * phase * (1. - phase);
  float front = clamp(phase + speed * (.72 * (p.y - .44) - .21 * p.x), 0., 1.);
  vec2 uv = vec2(.5 + p.x / mix(2.4, 1.08, tall), p.y);
  vec3 color;
  if (blend <= 0.) color = corona(uv, p);
  else if (blend < 1.) color = mix(corona(uv, p), curtain(uv, p), front);
  else if (blend == 1.) color = curtain(uv, p);
  else if (blend < 2.) color = mix(curtain(uv, p), rings(uv, p), front);
  else color = rings(uv, p);
  gl_FragColor = vec4(color, 1.);
}
