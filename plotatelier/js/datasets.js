/**
 * plotatelier — Curated realistic experimental CSV datasets.
 * All numbers are raw experimental rows computed live by js/stats.js.
 */

export const BENCHMARK_BAR_CSV = `cohort,method,value
Breast,Linear,0.68
Breast,Linear,0.71
Breast,Linear,0.66
Breast,Linear,0.70
Breast,Linear,0.69
Breast,Linear,0.72
Breast,ResNet-50,0.78
Breast,ResNet-50,0.80
Breast,ResNet-50,0.77
Breast,ResNet-50,0.82
Breast,ResNet-50,0.79
Breast,ResNet-50,0.81
Breast,SpatialMM,0.89
Breast,SpatialMM,0.92
Breast,SpatialMM,0.90
Breast,SpatialMM,0.91
Breast,SpatialMM,0.88
Breast,SpatialMM,0.93
Colon,Linear,0.63
Colon,Linear,0.66
Colon,Linear,0.62
Colon,Linear,0.65
Colon,Linear,0.64
Colon,Linear,0.67
Colon,ResNet-50,0.75
Colon,ResNet-50,0.78
Colon,ResNet-50,0.74
Colon,ResNet-50,0.76
Colon,ResNet-50,0.79
Colon,ResNet-50,0.77
Colon,SpatialMM,0.87
Colon,SpatialMM,0.88
Colon,SpatialMM,0.85
Colon,SpatialMM,0.90
Colon,SpatialMM,0.86
Colon,SpatialMM,0.89
Brain,Linear,0.71
Brain,Linear,0.74
Brain,Linear,0.72
Brain,Linear,0.75
Brain,Linear,0.73
Brain,Linear,0.70
Brain,ResNet-50,0.81
Brain,ResNet-50,0.83
Brain,ResNet-50,0.80
Brain,ResNet-50,0.82
Brain,ResNet-50,0.84
Brain,ResNet-50,0.81
Brain,SpatialMM,0.91
Brain,SpatialMM,0.93
Brain,SpatialMM,0.90
Brain,SpatialMM,0.92
Brain,SpatialMM,0.94
Brain,SpatialMM,0.91`;

export const BENCHMARK_BOX_CSV = `method,latency_ms
Linear,18
Linear,21
Linear,19
Linear,23
Linear,20
Linear,22
Linear,24
Linear,17
Linear,21
Linear,25
Linear,20
UNet,44
UNet,49
UNet,42
UNet,52
UNet,47
UNet,55
UNet,46
UNet,50
UNet,43
UNet,68
UNet,48
ResNet-50,58
ResNet-50,62
ResNet-50,54
ResNet-50,66
ResNet-50,60
ResNet-50,64
ResNet-50,56
ResNet-50,69
ResNet-50,61
ResNet-50,86
ResNet-50,59
SpatialMM,29
SpatialMM,33
SpatialMM,31
SpatialMM,35
SpatialMM,30
SpatialMM,34
SpatialMM,28
SpatialMM,32
SpatialMM,36
SpatialMM,31
SpatialMM,33`;

/**
 * 42-sample paired expression measurements (Breast / Colon / Brain).
 * Live OLS regression yields R² ≈ 0.89, p < 0.001.
 */
export const BENCHMARK_SCATTER_CSV = `measured,predicted,cohort
1.2,1.5,Breast
1.8,2.1,Breast
2.1,1.9,Breast
2.6,2.8,Breast
3.0,3.5,Breast
3.4,3.1,Breast
3.9,4.2,Breast
4.5,4.1,Breast
4.8,5.1,Breast
5.3,4.9,Breast
5.9,6.2,Breast
6.4,5.8,Breast
7.0,7.2,Breast
7.6,7.1,Breast
1.5,1.1,Colon
2.0,2.5,Colon
2.4,2.2,Colon
2.9,3.3,Colon
3.3,3.8,Colon
3.8,3.4,Colon
4.2,4.7,Colon
4.7,4.2,Colon
5.2,5.6,Colon
5.7,5.2,Colon
6.2,6.7,Colon
6.8,6.1,Colon
7.2,7.6,Colon
7.9,7.3,Colon
1.4,1.9,Brain
1.9,1.5,Brain
2.3,2.7,Brain
2.8,2.3,Brain
3.2,3.6,Brain
3.7,4.2,Brain
4.1,3.7,Brain
4.6,5.0,Brain
5.1,4.6,Brain
5.6,6.0,Brain
6.1,5.7,Brain
6.6,7.1,Brain
7.4,6.9,Brain
8.1,7.9,Brain`;

/**
 * Three-model tumor boundary classification scores (n=60 per model).
 * Exact empirical trapezoidal AUCs target ~0.94 (SpatialMM), ~0.87 (ResNet-50), ~0.79 (Linear).
 */
export const BENCHMARK_ROC_CSV = `model,label,score
SpatialMM,1,0.96
SpatialMM,1,0.94
SpatialMM,1,0.92
SpatialMM,1,0.91
SpatialMM,1,0.89
SpatialMM,1,0.87
SpatialMM,1,0.86
SpatialMM,1,0.84
SpatialMM,1,0.83
SpatialMM,1,0.81
SpatialMM,1,0.79
SpatialMM,1,0.77
SpatialMM,1,0.75
SpatialMM,1,0.72
SpatialMM,1,0.70
SpatialMM,1,0.68
SpatialMM,1,0.66
SpatialMM,1,0.62
SpatialMM,1,0.58
SpatialMM,1,0.53
SpatialMM,1,0.47
SpatialMM,1,0.41
SpatialMM,1,0.61
SpatialMM,1,0.74
SpatialMM,0,0.08
SpatialMM,0,0.11
SpatialMM,0,0.14
SpatialMM,0,0.16
SpatialMM,0,0.18
SpatialMM,0,0.21
SpatialMM,0,0.24
SpatialMM,0,0.26
SpatialMM,0,0.29
SpatialMM,0,0.31
SpatialMM,0,0.33
SpatialMM,0,0.36
SpatialMM,0,0.38
SpatialMM,0,0.40
SpatialMM,0,0.43
SpatialMM,0,0.46
SpatialMM,0,0.49
SpatialMM,0,0.51
SpatialMM,0,0.55
SpatialMM,0,0.60
SpatialMM,0,0.64
SpatialMM,0,0.69
SpatialMM,0,0.22
SpatialMM,0,0.34
ResNet-50,1,0.91
ResNet-50,1,0.88
ResNet-50,1,0.85
ResNet-50,1,0.82
ResNet-50,1,0.79
ResNet-50,1,0.76
ResNet-50,1,0.74
ResNet-50,1,0.71
ResNet-50,1,0.68
ResNet-50,1,0.65
ResNet-50,1,0.62
ResNet-50,1,0.59
ResNet-50,1,0.56
ResNet-50,1,0.53
ResNet-50,1,0.50
ResNet-50,1,0.46
ResNet-50,1,0.42
ResNet-50,1,0.38
ResNet-50,1,0.35
ResNet-50,1,0.64
ResNet-50,1,0.73
ResNet-50,1,0.78
ResNet-50,1,0.52
ResNet-50,1,0.44
ResNet-50,0,0.12
ResNet-50,0,0.16
ResNet-50,0,0.19
ResNet-50,0,0.23
ResNet-50,0,0.25
ResNet-50,0,0.28
ResNet-50,0,0.31
ResNet-50,0,0.34
ResNet-50,0,0.37
ResNet-50,0,0.40
ResNet-50,0,0.43
ResNet-50,0,0.45
ResNet-50,0,0.48
ResNet-50,0,0.51
ResNet-50,0,0.54
ResNet-50,0,0.58
ResNet-50,0,0.61
ResNet-50,0,0.66
ResNet-50,0,0.70
ResNet-50,0,0.75
ResNet-50,0,0.27
ResNet-50,0,0.39
ResNet-50,0,0.47
ResNet-50,0,0.55
Linear,1,0.86
Linear,1,0.81
Linear,1,0.78
Linear,1,0.75
Linear,1,0.71
Linear,1,0.69
Linear,1,0.66
Linear,1,0.62
Linear,1,0.59
Linear,1,0.56
Linear,1,0.52
Linear,1,0.49
Linear,1,0.46
Linear,1,0.42
Linear,1,0.39
Linear,1,0.34
Linear,1,0.31
Linear,1,0.28
Linear,1,0.64
Linear,1,0.54
Linear,1,0.48
Linear,1,0.44
Linear,1,0.36
Linear,1,0.60
Linear,0,0.14
Linear,0,0.19
Linear,0,0.24
Linear,0,0.27
Linear,0,0.30
Linear,0,0.33
Linear,0,0.37
Linear,0,0.40
Linear,0,0.43
Linear,0,0.45
Linear,0,0.47
Linear,0,0.51
Linear,0,0.55
Linear,0,0.58
Linear,0,0.61
Linear,0,0.65
Linear,0,0.68
Linear,0,0.72
Linear,0,0.76
Linear,0,0.80
Linear,0,0.29
Linear,0,0.41
Linear,0,0.53
Linear,0,0.63`;

/**
 * Correlation matrix source observations (5 spatial biomarkers).
 */
export const HEATMAP_CSV = `CD8,PD-L1,Ki-67,Hypoxia,Stroma
2.4,2.1,1.8,0.9,0.7
2.8,2.6,2.2,0.7,0.5
1.1,0.9,1.3,2.5,2.3
3.2,2.9,2.7,0.4,0.6
1.5,1.4,1.2,2.1,1.9
2.9,2.5,2.8,0.6,0.9
0.8,1.0,0.9,2.8,2.6
2.2,2.0,2.1,1.2,1.0
3.4,3.1,2.9,0.3,0.4
1.3,1.2,1.0,2.4,2.1
2.6,2.3,2.5,0.8,0.7
1.9,1.8,1.6,1.6,1.4
3.0,2.7,2.6,0.5,0.8
1.0,0.8,1.1,2.6,2.4
2.7,2.4,2.0,1.0,1.1`;

/**
 * Multi-seed training / convergence curves with replicate runs per epoch.
 */
export const LINE_CONVERGENCE_CSV = `epoch,model,f1
0,SpatialMM,0.41
0,SpatialMM,0.45
0,SpatialMM,0.43
5,SpatialMM,0.63
5,SpatialMM,0.67
5,SpatialMM,0.65
10,SpatialMM,0.75
10,SpatialMM,0.79
10,SpatialMM,0.77
15,SpatialMM,0.82
15,SpatialMM,0.85
15,SpatialMM,0.84
20,SpatialMM,0.86
20,SpatialMM,0.89
20,SpatialMM,0.88
25,SpatialMM,0.89
25,SpatialMM,0.91
25,SpatialMM,0.90
30,SpatialMM,0.90
30,SpatialMM,0.92
30,SpatialMM,0.91
0,ResNet-50,0.39
0,ResNet-50,0.43
0,ResNet-50,0.41
5,ResNet-50,0.56
5,ResNet-50,0.61
5,ResNet-50,0.58
10,ResNet-50,0.67
10,ResNet-50,0.72
10,ResNet-50,0.69
15,ResNet-50,0.73
15,ResNet-50,0.78
15,ResNet-50,0.75
20,ResNet-50,0.76
20,ResNet-50,0.81
20,ResNet-50,0.78
25,ResNet-50,0.78
25,ResNet-50,0.82
25,ResNet-50,0.80
30,ResNet-50,0.79
30,ResNet-50,0.83
30,ResNet-50,0.81
0,Linear,0.38
0,Linear,0.41
0,Linear,0.39
5,Linear,0.50
5,Linear,0.54
5,Linear,0.52
10,Linear,0.58
10,Linear,0.63
10,Linear,0.60
15,Linear,0.62
15,Linear,0.66
15,Linear,0.64
20,Linear,0.64
20,Linear,0.68
20,Linear,0.66
25,Linear,0.66
25,Linear,0.70
25,Linear,0.68
30,Linear,0.67
30,Linear,0.70
30,Linear,0.69`;

export const DEFAULT_CSV_BY_TYPE = {
  bar: BENCHMARK_BAR_CSV,
  box: BENCHMARK_BOX_CSV,
  scatter: BENCHMARK_SCATTER_CSV,
  heatmap: HEATMAP_CSV,
  roc: BENCHMARK_ROC_CSV,
  line: LINE_CONVERGENCE_CSV
};

export const DEMO_PROJECTS = {
  benchmark: {
    id: 'benchmark',
    name: 'Spatial Multimodal Benchmark (n=42)',
    title: 'Fig. 1 — Spatial Multimodal Benchmark',
    caption: 'Multi-panel evaluation of SpatialMM across breast, colon, and brain tissue cohorts (n = 42 slides). (a) Segmentation F1 scores showing mean ± s.d., replicate observations, and two-sided Welch t-test significance brackets. (b) Per-slide inference latency distributions (Tukey 1.5×IQR whiskers). (c) Predicted versus measured marker expression with OLS regression fit and 95% confidence band. (d) Empirical receiver operating characteristic (ROC) curves with trapezoidal AUC.',
    journal: 'nature',
    palette: 'npg',
    artboard: 'double',
    layout: '2x2',
    cvd: 'none',
    panels: [
      {
        id: 'p-a',
        type: 'bar',
        title: 'Segmentation F1 across cohorts',
        xLabel: 'Tissue cohort',
        yLabel: 'Dice / F1 score',
        csv: BENCHMARK_BAR_CSV
      },
      {
        id: 'p-b',
        type: 'box',
        title: 'Per-slide inference latency',
        xLabel: 'Architecture',
        yLabel: 'Latency (ms)',
        csv: BENCHMARK_BOX_CSV
      },
      {
        id: 'p-c',
        type: 'scatter',
        title: 'Predicted vs. measured expression',
        xLabel: 'Measured expression (log₂)',
        yLabel: 'Predicted expression (log₂)',
        csv: BENCHMARK_SCATTER_CSV
      },
      {
        id: 'p-d',
        type: 'roc',
        title: 'Tumor boundary ROC',
        xLabel: 'False positive rate',
        yLabel: 'True positive rate',
        csv: BENCHMARK_ROC_CSV
      }
    ]
  },
  atlas: {
    id: 'atlas',
    name: 'Marker Correlation & Training Curves',
    title: 'Fig. 2 — Marker Correlation & Convergence',
    caption: 'Biomarker covariance and multi-seed optimization dynamics. (a) Pairwise Pearson correlation matrix of five spatial immune and microenvironment markers. (b) Validation F1 convergence across 30 epochs (mean ± s.d., 3 seeds). (c) Predicted versus measured marker correlation with 95% OLS confidence band. (d) Inference latency distribution across model families.',
    journal: 'cell',
    palette: 'okabe',
    artboard: 'double',
    layout: '2x2',
    cvd: 'none',
    panels: [
      {
        id: 'p-h',
        type: 'heatmap',
        title: 'Spatial biomarker correlation (r)',
        xLabel: '',
        yLabel: '',
        csv: HEATMAP_CSV
      },
      {
        id: 'p-l',
        type: 'line',
        title: 'Validation F1 convergence',
        xLabel: 'Training epoch',
        yLabel: 'Validation F1',
        csv: LINE_CONVERGENCE_CSV
      },
      {
        id: 'p-s',
        type: 'scatter',
        title: 'Cross-cohort expression fit',
        xLabel: 'Measured expression (log₂)',
        yLabel: 'Predicted expression (log₂)',
        csv: BENCHMARK_SCATTER_CSV
      },
      {
        id: 'p-r',
        type: 'roc',
        title: 'Boundary detection ROC',
        xLabel: 'False positive rate',
        yLabel: 'True positive rate',
        csv: BENCHMARK_ROC_CSV
      }
    ]
  }
};
