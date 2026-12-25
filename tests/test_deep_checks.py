import json
from pathlib import Path
import sys
import unittest

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from deep_checks import data, random_folds, r2, square_folds

SAVED = json.loads((ROOT / "evidence/deep-checks.json").read_text())


class DeepCheckTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.X, cls.y = data()

    def test_a_square_is_never_split(self):
        for size in (0.25, 1.0):
            folds = square_folds(self.X, size, 0)
            seen = {}
            for cell, fold in zip(map(tuple, np.floor(self.X[:, :2] / size)), folds):
                self.assertEqual(seen.setdefault(cell, fold), fold)
            self.assertEqual(set(folds), {0, 1, 2, 3, 4})

    def test_random_folds_are_even(self):
        self.assertEqual(np.bincount(random_folds(20640, 0)).tolist(), [4128] * 5)

    def test_r2(self):
        self.assertEqual(r2(np.array([1.0, 2, 3]), np.array([1.0, 2, 3])), 1)
        self.assertEqual(r2(np.array([1.0, 2, 3]), np.array([2.0, 2, 2])), 0)

    def test_saved_results_tell_the_same_story(self):
        miss = [r["average_miss"] for r in SAVED["hidden_squares"]]
        self.assertEqual(miss, sorted(miss))
        self.assertLess(SAVED["range"]["before"], 0.87)
        self.assertGreaterEqual(SAVED["range"]["after"], 0.89)


if __name__ == "__main__":
    unittest.main()
