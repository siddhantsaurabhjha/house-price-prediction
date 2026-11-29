
import pandas as pd
import joblib

from sklearn.model_selection import train_test_split
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import OneHotEncoder
from sklearn.pipeline import Pipeline
from sklearn.ensemble import RandomForestRegressor, RandomForestClassifier
from sklearn.metrics import mean_absolute_error, accuracy_score

DATA_PATH = "datasets/house_price_demo_100k.csv"
MODEL_DIR = "models"

df = pd.read_csv(DATA_PATH)

print("Dataset shape:", df.shape)


features = [
    "city", "locality", "property_type",
    "bhk", "area_sqft", "bathrooms",
    "floor", "total_floors",
    "property_age_years", "furnishing",
    "parking_spaces", "has_lift",
    "gated_community", "metro_distance_km",
    "hospital_distance_km", "school_distance_km",
    "amenity_score"
]

X = df[features]

categorical = [
    "city", "locality", "property_type", "furnishing"
]

numerical = [col for col in features if col not in categorical]

preprocessor = ColumnTransformer([
    ("cat", OneHotEncoder(handle_unknown="ignore"), categorical),
    ("num", "passthrough", numerical)
])

def train_model(target, model_name, model_type="regression"):
    

    y = df[target]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )

    if model_type == "classification":
        estimator = RandomForestClassifier(
            n_estimators=120,
            min_samples_leaf=2,
            n_jobs=-1,
            random_state=42
        )
    else:
        estimator = RandomForestRegressor(
            n_estimators=120,
            min_samples_leaf=2,
            n_jobs=-1,
            random_state=42
        )

    pipeline = Pipeline([
        ("preprocessor", preprocessor),
        ("model", estimator)
    ])

    pipeline.fit(X_train, y_train)

    predictions = pipeline.predict(X_test)

    if model_type == "classification":
        score = accuracy_score(y_test, predictions)
        print("Accuracy:", round(score * 100, 2), "%")
    else:
        score = mean_absolute_error(y_test, predictions)
        print("MAE:", round(score, 2))

    joblib.dump(pipeline, f"{MODEL_DIR}/{model_name}.pkl")

    


if __name__ == "__main__":

    train_model(
        "current_price_inr",
        "price_model"
    )

    train_model(
        "price_after_6m_inr",
        "trend_6m_model"
    )

    train_model(
        "price_after_12m_inr",
        "trend_12m_model"
    )

    train_model(
        "trend_label_12m",
        "trend_classifier",
        "classification"
    )

    
