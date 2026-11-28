from datasets import load_dataset
import pandas as pd

# 1. Download the dataset
print("Downloading dataset...")
ds = load_dataset("newfacade/LeetCodeDataset", split="train")
df = ds.to_pandas()

# 2. Print the actual column names so we know what they are for the React frontend!
print("\nThe dataset has these columns:")
print(list(df.columns))
print("\n")

# 3. Keep it small for the presentation (Top 100 problems) - Grabbing ALL columns this time
df_clean = df.head(100)

# 4. Export to JSON
df_clean.to_json("problems.json", orient="records")
print("Successfully saved 100 problems to problems.json!")