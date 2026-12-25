# California house prices, 1990

Predicts the median house value of 20,640 California census areas from the 1990 census.

**[Click the map to get an estimate](https://kartikeya-rana-2004.github.io/House-Price-prediction-model/)**

The page runs a trained gradient boosting model in your browser. Values are in 1990 dollars, so don't use them to price a home today.

## Results

Every model used the same split: 80% of areas for training, 20% held back for testing.

| Model | R² | RMSE | Average miss |
| :--- | ---: | ---: | ---: |
| Histogram gradient boosting | 0.840 | $45,762 | $30,411 |
| The smaller version on the page | 0.835 | $46,476 | $31,059 |
| Random forest | 0.810 | $49,882 | $31,938 |
| Ridge regression | 0.628 | $69,828 | $50,548 |

- Half of the page's estimates are within $20,892, and 82% are within $50,000.
- The page's "90% range" holds the true value for 90.3% of test areas. The first version held 84.8%, so I widened it.
- Location matters more than income. Shuffling latitude or longitude hurts the estimates most, and shuffling income raises RMSE by $41,054.
- The census capped values at $500,001, so the model can't learn prices above that.
- This is one random split. Nearby areas fall on both sides of it, so the model can copy the house next door. The next section measures how much that flatters the score.

## Would it work somewhere new?

`scripts/deep_checks.py` hides whole squares of the map from the model, then asks it to price them. Each figure is an average of five runs.

| Hidden from the model | Average miss | Without knowing the location |
| :--- | ---: | ---: |
| Random areas, the usual test | $31,191 | $46,721 |
| Quarter-degree squares | $40,010 | $48,403 |
| Half-degree squares | $42,528 | $48,848 |
| One-degree squares, about 69 miles tall | $49,102 | $50,179 |
| Two-degree squares | $50,909 | $48,908 |

So the $31,000 figure is fair for a gap between known neighbors, and too kind for a new place. Once whole squares of two degrees are hidden, knowing the location no longer helps.

The same script fixes the range. It keeps part of the training set back, measures how often the range is wrong there, and widens it by $4,683 on each side. On the test areas the range then holds the true value 90.3% of the time, up from 84.8%.

The notebook uses its own features and split. Its best random forest scores R² 0.82.

## Files

| Path | Contents |
| :--- | :--- |
| `california_housing_analysis.ipynb` | Exploration, linear regression and random forest |
| `housing.csv` | The dataset |
| `scripts/export_site_model.py` | Trains the models above and exports one for the page |
| `scripts/deep_checks.py` | The hidden-square test and the corrected range, saved in `evidence/` |
| `web/` | Page source |

## Run the notebook

```bash
pip install -r requirements.txt
jupyter notebook california_housing_analysis.ipynb
```

## Run the deeper checks

```bash
python scripts/deep_checks.py          # about 40 seconds
python -m unittest discover -s tests
```

## Rebuild the page

`index.html` is one self-contained file built from `web/`. Edit the source in `web/src`, not `index.html`.

```bash
python scripts/export_site_model.py   # recalculates the page's data
cd web
npm install
npm run build     # writes ../index.html
```

Third-party components and fonts are listed in [web/THIRD_PARTY.md](web/THIRD_PARTY.md).

## Author

Kartikeya Rana, Applied Data Science, Penn State (graduated December 2026)

[Portfolio](https://kartikeya-rana.kartikeya-rana-portfolio.workers.dev/) · [LinkedIn](https://linkedin.com/in/kartikeyarana2004) · [GitHub](https://github.com/Kartikeya-Rana-2004) · [kartikeyarana2004@gmail.com](mailto:kartikeyarana2004@gmail.com)
