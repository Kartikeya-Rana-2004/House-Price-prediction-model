# California house prices, 1990

Predicts the median house value of 20,640 California census areas from the 1990 census.

**[Click the map to get an estimate](https://kartikeya-rana-2004.github.io/House-Price-prediction-model/)**

The page runs a trained gradient boosting model in your browser. Values are in 1990 dollars, so don't use them to price a home today.

## Results

Every model used the same split: 80% of areas for training, 20% held back for testing.

| Model | R² | RMSE | Average miss |
| :--- | ---: | ---: | ---: |
| Histogram gradient boosting | 0.835 | $46,443 | $30,768 |
| The smaller version on the page | 0.834 | $46,615 | $31,023 |
| Random forest | 0.810 | $49,882 | $31,938 |
| Ridge regression | 0.628 | $69,828 | $50,548 |

- The page's "90% range" contained the true value for 85.4% of test areas, so it is a little too narrow.
- Location matters more than income. Shuffling latitude or longitude hurts the estimates most, and shuffling income raises RMSE by $42,639.
- The census capped values at $500,001, so the model can't learn prices above that.
- This is one random split, not cross-validation. Nearby areas can fall on both sides, which makes the scores look better than they would for a new region.

The notebook uses its own features and split. Its best random forest scores R² 0.82.

## Files

| Path | Contents |
| :--- | :--- |
| `california_housing_analysis.ipynb` | Exploration, linear regression and random forest |
| `housing.csv` | The dataset |
| `scripts/export_site_model.py` | Trains the models above and exports one for the page |
| `web/` | Page source |

## Run the notebook

```bash
pip install -r requirements.txt
jupyter notebook california_housing_analysis.ipynb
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

Kartikeya Rana, Applied Data Science at Penn State (graduating December 2026)

[Portfolio](https://kartikeya-rana-2004.github.io/engineering-portfolio/) · [LinkedIn](https://linkedin.com/in/kartikeyarana2004) · [GitHub](https://github.com/Kartikeya-Rana-2004) · [kartikeyarana2004@gmail.com](mailto:kartikeyarana2004@gmail.com)
