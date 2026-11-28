function svgToDataUrl(svgBody: string): string {
  const fullSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="420" viewBox="0 0 760 420">${svgBody}</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(fullSvg, 'utf8').toString('base64')}`;
}

/**
 * CS201: Binary Max-Heap & Build-Heap O(n) Height Summation Diagram
 */
export function getCs201TreeDiagram(): string {
  return svgToDataUrl(`
    <style>
      .t { font-family: ui-sans-serif, system-ui, sans-serif; fill: #0f172a; }
      .m { font-family: ui-monospace, monospace; fill: #2563eb; }
    </style>
    <text x="24" y="34" font-size="16" font-weight="700" class="t">CS201: Bottom-Up Heapify &amp; Red-Black Height Bounds</text>
    <line x1="24" y1="44" x2="430" y2="44" stroke="#2563eb" stroke-width="2"/>

    <!-- Tree edges -->
    <line x1="220" y1="90" x2="130" y2="165" stroke="#0f172a" stroke-width="2.5"/>
    <line x1="220" y1="90" x2="310" y2="165" stroke="#0f172a" stroke-width="2.5"/>
    <line x1="130" y1="165" x2="80" y2="245" stroke="#0f172a" stroke-width="2.5"/>
    <line x1="130" y1="165" x2="175" y2="245" stroke="#0f172a" stroke-width="2.5"/>
    <line x1="310" y1="165" x2="265" y2="245" stroke="#0f172a" stroke-width="2.5"/>
    <line x1="310" y1="165" x2="360" y2="245" stroke="#0f172a" stroke-width="2.5"/>

    <!-- Nodes -->
    <circle cx="220" cy="90" r="22" fill="#eff6ff" stroke="#2563eb" stroke-width="2.5"/>
    <text x="220" y="96" font-size="14" font-weight="700" text-anchor="middle" class="t">92</text>

    <circle cx="130" cy="165" r="21" fill="#ffffff" stroke="#0f172a" stroke-width="2.5"/>
    <text x="130" y="171" font-size="14" font-weight="700" text-anchor="middle" class="t">74</text>

    <circle cx="310" cy="165" r="21" fill="#ecfdf5" stroke="#059669" stroke-width="2.5"/>
    <text x="310" y="171" font-size="14" font-weight="700" text-anchor="middle" class="t">81</text>

    <circle cx="80" cy="245" r="19" fill="#ffffff" stroke="#0f172a" stroke-width="2"/>
    <text x="80" y="250" font-size="13" font-weight="600" text-anchor="middle" class="t">45</text>

    <circle cx="175" cy="245" r="19" fill="#ffffff" stroke="#0f172a" stroke-width="2"/>
    <text x="175" y="250" font-size="13" font-weight="600" text-anchor="middle" class="t">62</text>

    <circle cx="265" cy="245" r="19" fill="#ffffff" stroke="#0f172a" stroke-width="2"/>
    <text x="265" y="250" font-size="13" font-weight="600" text-anchor="middle" class="t">30</text>

    <circle cx="360" cy="245" r="19" fill="#ffffff" stroke="#0f172a" stroke-width="2"/>
    <text x="360" y="250" font-size="13" font-weight="600" text-anchor="middle" class="t">19</text>

    <!-- Height labels -->
    <text x="405" y="95" font-size="12" class="m">h = 2 (1 node)</text>
    <text x="405" y="170" font-size="12" class="m">h = 1 (2 nodes)</text>
    <text x="405" y="250" font-size="12" class="m">h = 0 (leaves)</text>

    <!-- Array representation -->
    <rect x="30" y="305" width="380" height="42" fill="#f8fafc" stroke="#0f172a" stroke-width="1.8" rx="4"/>
    <text x="44" y="331" font-size="13" font-weight="600" class="m">A = [ 92, 74, 81, 45, 62, 30, 19 ]</text>

    <!-- Equation Box -->
    <rect x="435" y="290" width="300" height="104" fill="#fef2f2" stroke="#dc2626" stroke-width="2" rx="6"/>
    <text x="450" y="316" font-size="13" font-weight="700" fill="#dc2626">Exam Proof Key:</text>
    <text x="450" y="340" font-size="12" class="t">T(n) = Sum_{h=0..lg n} (n / 2^(h+1)) * O(h)</text>
    <text x="450" y="362" font-size="12" class="t">     &lt;= c * n * Sum (h / 2^h) = 2cn = O(n)</text>
    <text x="450" y="382" font-size="11" fill="#059669">RB-Tree Invariant: bh(x) &gt;= h(x)/2</text>
  `);
}

/**
 * CS204: 32-Bit Two-Level Page Table Bit-Split & TLB Diagram
 */
export function getCs204PagingDiagram(): string {
  return svgToDataUrl(`
    <style>
      .t { font-family: ui-sans-serif, system-ui, sans-serif; fill: #0f172a; }
      .m { font-family: ui-monospace, monospace; fill: #0f172a; }
    </style>
    <text x="24" y="34" font-size="16" font-weight="700" class="t">CS204: Two-Level Virtual Address Translation (4 KB Pages)</text>
    <line x1="24" y1="44" x2="495" y2="44" stroke="#2563eb" stroke-width="2"/>

    <!-- Virtual Address Box -->
    <rect x="60" y="75" width="180" height="44" fill="#eff6ff" stroke="#2563eb" stroke-width="2"/>
    <rect x="240" y="75" width="180" height="44" fill="#ecfdf5" stroke="#059669" stroke-width="2"/>
    <rect x="420" y="75" width="220" height="44" fill="#f8fafc" stroke="#0f172a" stroke-width="2"/>
    <text x="150" y="102" font-size="13" font-weight="700" text-anchor="middle" fill="#2563eb">Dir p1 (10 bits)</text>
    <text x="330" y="102" font-size="13" font-weight="700" text-anchor="middle" fill="#059669">Table p2 (10 bits)</text>
    <text x="530" y="102" font-size="13" font-weight="700" text-anchor="middle" class="t">Offset d (12 bits)</text>

    <!-- Page Dir & Page Table -->
    <rect x="75" y="175" width="150" height="125" fill="#ffffff" stroke="#2563eb" stroke-width="2" rx="4"/>
    <text x="150" y="196" font-size="12" font-weight="700" text-anchor="middle" fill="#2563eb">Page Directory</text>
    <line x1="75" y1="210" x2="225" y2="210" stroke="#cbd5e1"/>
    <rect x="82" y="232" width="136" height="24" fill="#dbeafe" stroke="#2563eb"/>
    <text x="150" y="248" font-size="11" text-anchor="middle" class="m">PDE[p1] -&gt; PT Base</text>

    <rect x="285" y="175" width="150" height="125" fill="#ffffff" stroke="#059669" stroke-width="2" rx="4"/>
    <text x="360" y="196" font-size="12" font-weight="700" text-anchor="middle" fill="#059669">Outer Page Table</text>
    <line x1="285" y1="210" x2="435" y2="210" stroke="#cbd5e1"/>
    <rect x="292" y="252" width="136" height="24" fill="#d1fae5" stroke="#059669"/>
    <text x="360" y="268" font-size="11" text-anchor="middle" class="m">PTE[p2] -&gt; Frame f</text>

    <rect x="495" y="175" width="175" height="125" fill="#ffffff" stroke="#0f172a" stroke-width="2" rx="4"/>
    <text x="582" y="196" font-size="12" font-weight="700" text-anchor="middle" class="t">Physical Frame</text>
    <line x1="495" y1="210" x2="670" y2="210" stroke="#cbd5e1"/>
    <text x="582" y="265" font-size="12" font-weight="700" text-anchor="middle" fill="#dc2626">PhysAddr = f || d</text>

    <!-- Arrows -->
    <path d="M150 119 L150 172" stroke="#2563eb" stroke-width="2" fill="none"/>
    <path d="M218 244 L285 218" stroke="#2563eb" stroke-width="2" fill="none"/>
    <path d="M330 119 L330 172" stroke="#059669" stroke-width="2" fill="none"/>
    <path d="M428 264 L495 255" stroke="#059669" stroke-width="2" fill="none"/>

    <!-- Formula -->
    <rect x="60" y="330" width="610" height="62" fill="#f8fafc" stroke="#0f172a" stroke-width="1.8" rx="6"/>
    <text x="76" y="355" font-size="12" font-weight="700" fill="#dc2626">TLB Effective Access Time (2-level walk on miss):</text>
    <text x="76" y="378" font-size="12" class="m">EAT = alpha * (TLB + Mem) + (1 - alpha) * (TLB + 3 * Mem)</text>
  `);
}

/**
 * EC202: Wien Bridge Oscillator & Bode Phase Margin Diagram
 */
export function getEc202CircuitDiagram(): string {
  return svgToDataUrl(`
    <style>
      .t { font-family: ui-sans-serif, system-ui, sans-serif; fill: #0f172a; }
      .m { font-family: ui-monospace, monospace; fill: #2563eb; }
    </style>
    <text x="24" y="34" font-size="16" font-weight="700" class="t">EC202: Wien Bridge Oscillator &amp; Barkhausen Stability</text>
    <line x1="24" y1="44" x2="455" y2="44" stroke="#2563eb" stroke-width="2"/>

    <!-- Op-Amp triangle -->
    <polygon points="240,120 240,230 340,175" fill="#eff6ff" stroke="#0f172a" stroke-width="2.5"/>
    <text x="255" y="155" font-size="16" font-weight="700" class="t">+</text>
    <text x="255" y="205" font-size="18" font-weight="700" class="t">-</text>
    <line x1="340" y1="175" x2="405" y2="175" stroke="#0f172a" stroke-width="2.5"/>
    <text x="380" y="164" font-size="12" font-weight="700" fill="#dc2626">Vout</text>

    <!-- Feedback divider -->
    <line x1="370" y1="175" x2="370" y2="275" stroke="#0f172a" stroke-width="2"/>
    <rect x="275" y="264" width="55" height="22" fill="#ffffff" stroke="#059669" stroke-width="2"/>
    <text x="302" y="279" font-size="11" text-anchor="middle" fill="#059669">Rf=2R1</text>
    <line x1="330" y1="275" x2="370" y2="275" stroke="#0f172a" stroke-width="2"/>
    <line x1="205" y1="275" x2="275" y2="275" stroke="#0f172a" stroke-width="2"/>
    <line x1="205" y1="198" x2="205" y2="275" stroke="#0f172a" stroke-width="2"/>
    <line x1="205" y1="198" x2="240" y2="198" stroke="#0f172a" stroke-width="2"/>

    <!-- Series R-C lead network -->
    <line x1="75" y1="150" x2="240" y2="150" stroke="#2563eb" stroke-width="2"/>
    <rect x="95" y="139" width="42" height="22" fill="#ffffff" stroke="#2563eb" stroke-width="2"/>
    <text x="116" y="154" font-size="11" text-anchor="middle" class="m">R</text>
    <line x1="168" y1="138" x2="168" y2="162" stroke="#2563eb" stroke-width="2.5"/>
    <line x1="178" y1="138" x2="178" y2="162" stroke="#2563eb" stroke-width="2.5"/>
    <text x="173" y="130" font-size="11" text-anchor="middle" class="m">C</text>

    <!-- Parallel R//C to GND -->
    <line x1="210" y1="150" x2="210" y2="235" stroke="#2563eb" stroke-width="2"/>
    <text x="178" y="220" font-size="11" class="m">R // C</text>
    <line x1="195" y1="235" x2="225" y2="235" stroke="#0f172a" stroke-width="2.5"/>
    <line x1="202" y1="242" x2="218" y2="242" stroke="#0f172a" stroke-width="2"/>

    <!-- Bode Curve Box -->
    <rect x="445" y="72" width="290" height="190" fill="#f8fafc" stroke="#0f172a" stroke-width="1.8" rx="6"/>
    <text x="462" y="96" font-size="12" font-weight="700" class="t">Bode Gain &amp; Phase Margin</text>
    <line x1="472" y1="230" x2="715" y2="230" stroke="#64748b" stroke-width="1.5"/>
    <line x1="472" y1="112" x2="472" y2="230" stroke="#64748b" stroke-width="1.5"/>
    <path d="M475 215 Q560 120 620 155 T710 215" fill="none" stroke="#2563eb" stroke-width="2.5"/>
    <circle cx="585" cy="144" r="4" fill="#dc2626"/>
    <text x="585" y="132" font-size="11" font-weight="700" fill="#dc2626">f0 (beta = 1/3)</text>

    <!-- Formulas -->
    <rect x="40" y="315" width="695" height="78" fill="#fef2f2" stroke="#dc2626" stroke-width="1.8" rx="6"/>
    <text x="58" y="341" font-size="12" font-weight="700" fill="#dc2626">Oscillation &amp; Viva Rubric Checkpoints:</text>
    <text x="58" y="363" font-size="12" class="m">1) f0 = 1 / (2 * pi * R * C)   |   2) Av = 1 + Rf/R1 = 3.05 (slight startup margin)</text>
    <text x="58" y="382" font-size="11" class="t">3) Use JFET / diode AGC in Rf so Vout stabilizes cleanly at 3.2 Vpp without op-amp rail clipping.</text>
  `);
}

/**
 * ME205: Rankine Cycle T-s Diagram & Isentropic Turbine Efficiency
 */
export function getMe205ThermoDiagram(): string {
  return svgToDataUrl(`
    <style>
      .t { font-family: ui-sans-serif, system-ui, sans-serif; fill: #0f172a; }
      .m { font-family: ui-monospace, monospace; fill: #2563eb; }
    </style>
    <text x="24" y="34" font-size="16" font-weight="700" class="t">ME205: Superheated Rankine Cycle on T-s Diagram</text>
    <line x1="24" y1="44" x2="435" y2="44" stroke="#2563eb" stroke-width="2"/>

    <!-- Axes -->
    <line x1="70" y1="335" x2="420" y2="335" stroke="#0f172a" stroke-width="2.5"/>
    <line x1="70" y1="80" x2="70" y2="335" stroke="#0f172a" stroke-width="2.5"/>
    <text x="52" y="92" font-size="13" font-weight="700" class="t">T</text>
    <text x="415" y="355" font-size="13" font-weight="700" class="t">s</text>

    <!-- Saturation Dome -->
    <path d="M115 315 Q235 120 355 315" fill="none" stroke="#64748b" stroke-width="2" stroke-dasharray="5,4"/>
    <text x="235" y="192" font-size="11" text-anchor="middle" fill="#64748b">Vapor Dome</text>

    <!-- Cycle 1 -> 2 -> 3 -> 4s -> 1 -->
    <path d="M135 280 L135 258 L195 160 L300 120 L300 280 Z" fill="none" stroke="#2563eb" stroke-width="2.5"/>
    <!-- Actual expansion 3 -> 4 -->
    <line x1="300" y1="120" x2="326" y2="280" stroke="#dc2626" stroke-width="2.5" stroke-dasharray="5,3"/>

    <circle cx="135" cy="280" r="4" fill="#0f172a"/>
    <text x="118" y="294" font-size="11" font-weight="700" class="t">1</text>
    <circle cx="135" cy="258" r="4" fill="#0f172a"/>
    <text x="118" y="256" font-size="11" font-weight="700" class="t">2</text>
    <circle cx="300" cy="120" r="5" fill="#dc2626"/>
    <text x="312" y="122" font-size="12" font-weight="700" fill="#dc2626">3 (Superheated)</text>
    <circle cx="300" cy="280" r="4" fill="#2563eb"/>
    <text x="290" y="297" font-size="11" font-weight="700" class="m">4s</text>
    <circle cx="326" cy="280" r="4" fill="#dc2626"/>
    <text x="332" y="297" font-size="11" font-weight="700" fill="#dc2626">4</text>

    <!-- Equations Panel -->
    <rect x="445" y="88" width="290" height="246" fill="#f8fafc" stroke="#0f172a" stroke-width="1.8" rx="6"/>
    <text x="462" y="114" font-size="13" font-weight="700" class="t">Steady-Flow Energy Balance</text>
    <text x="462" y="142" font-size="12" class="m">1) Pump: w_p = v1 * (P2 - P1)</text>
    <text x="462" y="168" font-size="12" class="m">2) Boiler: q_in = h3 - h2</text>
    <text x="462" y="194" font-size="12" fill="#dc2626" font-family="ui-monospace, monospace">3) Isentropic: s4s = s3</text>
    <text x="462" y="218" font-size="12" class="t">   x4s = (s3 - sf) / sfg</text>
    <text x="462" y="242" font-size="12" class="t">   h4s = hf + x4s * hfg</text>
    <text x="462" y="272" font-size="12" fill="#059669" font-family="ui-monospace, monospace">4) eta_T = (h3 - h4)/(h3 - h4s)</text>
    <text x="462" y="302" font-size="11" fill="#059669">Dr. Lindqvist Tip: Draw control</text>
    <text x="462" y="318" font-size="11" fill="#059669">volume box before SFEE!</text>
  `);
}

/**
 * CE201: Two-Span Beam Free-Body Diagram & Hardy Cross Moment Distribution
 */
export function getCe201BeamDiagram(): string {
  return svgToDataUrl(`
    <style>
      .t { font-family: ui-sans-serif, system-ui, sans-serif; fill: #0f172a; }
      .m { font-family: ui-monospace, monospace; fill: #2563eb; }
    </style>
    <text x="24" y="34" font-size="16" font-weight="700" class="t">CE201: Two-Span Beam FBD &amp; Settlement Fixed-End Moments</text>
    <line x1="24" y1="44" x2="495" y2="44" stroke="#2563eb" stroke-width="2"/>

    <!-- Beam A - B - C -->
    <line x1="70" y1="150" x2="480" y2="150" stroke="#0f172a" stroke-width="5"/>
    <!-- Fixed wall at A -->
    <line x1="70" y1="115" x2="70" y2="185" stroke="#0f172a" stroke-width="3.5"/>
    <!-- Rollers at B and C -->
    <polygon points="275,153 263,173 287,173" fill="#eff6ff" stroke="#0f172a" stroke-width="2"/>
    <polygon points="480,153 468,173 492,173" fill="#eff6ff" stroke="#0f172a" stroke-width="2"/>

    <!-- Point Load P on span AB -->
    <line x1="172" y1="92" x2="172" y2="144" stroke="#dc2626" stroke-width="3"/>
    <polygon points="172,148 166,136 178,136" fill="#dc2626"/>
    <text x="172" y="84" font-size="12" font-weight="700" text-anchor="middle" fill="#dc2626">P = 24 kN</text>

    <!-- UDL on span BC -->
    <rect x="280" y="114" width="196" height="28" fill="#dbeafe" fill-opacity="0.5" stroke="#2563eb" stroke-width="1.5"/>
    <text x="378" y="106" font-size="12" font-weight="700" text-anchor="middle" fill="#2563eb">w = 8 kN/m</text>

    <!-- Support settlement at B -->
    <line x1="275" y1="180" x2="275" y2="215" stroke="#059669" stroke-width="2.5"/>
    <text x="285" y="205" font-size="11" font-weight="700" fill="#059669">delta = 5 mm</text>

    <text x="82" y="196" font-size="12" font-weight="700" class="t">A</text>
    <text x="255" y="196" font-size="12" font-weight="700" class="t">B</text>
    <text x="486" y="196" font-size="12" font-weight="700" class="t">C</text>

    <!-- Bending Moment Sketch -->
    <text x="70" y="252" font-size="12" font-weight="700" class="t">Bending Moment Diagram (CW = +ve convention):</text>
    <line x1="70" y1="305" x2="480" y2="305" stroke="#64748b" stroke-width="1.5"/>
    <path d="M70 280 Q172 365 275 268 Q378 360 480 305" fill="none" stroke="#2563eb" stroke-width="2.5"/>

    <!-- Hardy Cross Formula Box -->
    <rect x="515" y="88" width="220" height="260" fill="#f8fafc" stroke="#0f172a" stroke-width="1.8" rx="6"/>
    <text x="530" y="116" font-size="13" font-weight="700" class="t">Hardy Cross Rules</text>
    <text x="530" y="145" font-size="12" class="m">FEM_load(AB) = -PL/8</text>
    <text x="530" y="168" font-size="12" class="m">FEM_load(BA) = +PL/8</text>
    <text x="530" y="198" font-size="12" fill="#059669" font-family="ui-monospace, monospace">FEM_settle:</text>
    <text x="530" y="218" font-size="12" fill="#059669" font-family="ui-monospace, monospace">  -(6EI*delta)/L^2</text>
    <text x="530" y="248" font-size="12" fill="#dc2626" font-family="ui-monospace, monospace">Carry-over COF = +0.5</text>
    <text x="530" y="278" font-size="11" class="t">DF_BA = K_BA / (K_BA + K_BC)</text>
    <text x="530" y="302" font-size="11" class="t">Pinned C: K_BC = 3EI/L</text>
    <text x="530" y="326" font-size="11" fill="#dc2626">Declare CW=+ at top!</text>
  `);
}

/**
 * IT202: Raft Consensus & Quorum Intersection Diagram
 */
export function getIt202RaftDiagram(): string {
  return svgToDataUrl(`
    <style>
      .t { font-family: ui-sans-serif, system-ui, sans-serif; fill: #0f172a; }
      .m { font-family: ui-monospace, monospace; fill: #2563eb; }
    </style>
    <text x="24" y="34" font-size="16" font-weight="700" class="t">IT202: Raft Term 4 Log Matching &amp; R+W &gt; N Quorums</text>
    <line x1="24" y1="44" x2="465" y2="44" stroke="#2563eb" stroke-width="2"/>

    <!-- Quorum Zone -->
    <rect x="45" y="75" width="380" height="205" fill="#eff6ff" stroke="#2563eb" stroke-width="2" stroke-dasharray="6,4" rx="10"/>
    <text x="62" y="98" font-size="12" font-weight="700" fill="#2563eb">Majority Quorum Partition (3 of 5 nodes)</text>

    <!-- Nodes N1, N2, N3 -->
    <circle cx="135" cy="175" r="32" fill="#ffffff" stroke="#059669" stroke-width="3"/>
    <text x="135" y="172" font-size="13" font-weight="700" text-anchor="middle" fill="#059669">N1</text>
    <text x="135" y="188" font-size="10" text-anchor="middle" class="t">Leader T4</text>

    <circle cx="315" cy="135" r="28" fill="#ffffff" stroke="#2563eb" stroke-width="2.5"/>
    <text x="315" y="139" font-size="13" font-weight="700" text-anchor="middle" class="t">N2</text>

    <circle cx="315" cy="225" r="28" fill="#ffffff" stroke="#2563eb" stroke-width="2.5"/>
    <text x="315" y="229" font-size="13" font-weight="700" text-anchor="middle" class="t">N3</text>

    <!-- Arrows -->
    <line x1="166" y1="165" x2="285" y2="138" stroke="#059669" stroke-width="2.5"/>
    <line x1="166" y1="185" x2="285" y2="220" stroke="#059669" stroke-width="2.5"/>
    <text x="225" y="140" font-size="10" text-anchor="middle" fill="#059669">AppendEntries</text>

    <!-- Network Partition -->
    <line x1="455" y1="75" x2="455" y2="285" stroke="#dc2626" stroke-width="3" stroke-dasharray="8,6"/>
    <text x="455" y="68" font-size="11" font-weight="700" text-anchor="middle" fill="#dc2626">Network Partition</text>

    <!-- Isolated nodes -->
    <circle cx="545" cy="140" r="26" fill="#fef2f2" stroke="#dc2626" stroke-width="2"/>
    <text x="545" y="144" font-size="12" font-weight="700" text-anchor="middle" fill="#dc2626">N4 (T3)</text>
    <circle cx="545" cy="225" r="26" fill="#fef2f2" stroke="#dc2626" stroke-width="2"/>
    <text x="545" y="229" font-size="12" font-weight="700" text-anchor="middle" fill="#dc2626">N5</text>

    <!-- Summary Box -->
    <rect x="45" y="305" width="665" height="86" fill="#f8fafc" stroke="#0f172a" stroke-width="1.8" rx="6"/>
    <text x="62" y="330" font-size="12" font-weight="700" fill="#dc2626">Dr. Arvind Nair Grading Criteria:</text>
    <text x="62" y="352" font-size="12" class="m">1) Quorum Overlap: R + W &gt; N (e.g. 3 + 3 &gt; 5) guarantees latest committed term seen.</text>
    <text x="62" y="373" font-size="12" class="t">2) Uncommitted Term 3 entries on N4 are overwritten by Term 4 Leader N1 via prevLogIndex match.</text>
  `);
}
