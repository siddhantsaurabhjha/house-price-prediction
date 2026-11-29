
from fastapi import FastAPI, HTTPException, UploadFile, File
import io
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
import joblib
import pandas as pd
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="House Price Prediction API",)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
    "http://localhost:5500",
    "http://127.0.0.1:5500"
    
],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

try:
    price_model = joblib.load("models/price_model.pkl")
    trend_6m_model = joblib.load("models/trend_6m_model.pkl")
    trend_12m_model = joblib.load("models/trend_12m_model.pkl")
    trend_classifier = joblib.load("models/trend_classifier.pkl")

    print("All ML models loaded successfully!")

except Exception as e:
    raise RuntimeError(f"Model loading failed: {e}")



class HouseData(BaseModel):

    city: str
    locality: str
    property_type: str
    bhk: int = Field(gt=0)
    area_sqft: float = Field(gt=0)
    bathrooms: int = Field(gt=0)
    floor: int = Field(ge=0)
    total_floors: int = Field(gt=0)
    property_age_years: int = Field(ge=0)
    furnishing: str
    parking_spaces: int = Field(ge=0)
    has_lift: int = Field(ge=0, le=1)
    gated_community: int = Field(ge=0, le=1)
    metro_distance_km: float = Field(ge=0)
    hospital_distance_km: float = Field(ge=0)
    school_distance_km: float = Field(ge=0)

    amenity_score: int = Field(ge=1, le=10)


def prepare_data(data: HouseData):

    return pd.DataFrame([data.model_dump()])


@app.get("/")
def home():

    return {
        "message": "House Price Prediction API is running!",
        
    }



@app.post("/predict-price")
def predict_price(data: HouseData):

    try:

        input_data = prepare_data(data)

        prediction = price_model.predict(input_data)[0]

        return {
            "city": data.city,
            "locality": data.locality,
            "estimated_price_inr": round(float(prediction), 2)
        }

    except Exception as e:

        raise HTTPException(status_code=500, detail=str(e))



@app.post("/predict-trend")
def predict_trend(data: HouseData):

    try:

        input_data = prepare_data(data)

        price_now = price_model.predict(input_data)[0]

        price_6m = trend_6m_model.predict(input_data)[0]

        price_12m = trend_12m_model.predict(input_data)[0]

        trend = trend_classifier.predict(input_data)[0]

        return {
            "city": data.city,
            "locality": data.locality,

            "current_price_inr": round(float(price_now), 2),

            "predicted_price_6m_inr": round(float(price_6m), 2),

            "predicted_price_12m_inr": round(float(price_12m), 2),

            "trend_12m": str(trend),

            "growth_6m_percent": round(
                float((price_6m - price_now) / price_now * 100), 2
            ),

            "growth_12m_percent": round(
                float((price_12m - price_now) / price_now * 100), 2
            )
        }

    except Exception as e:

        raise HTTPException(status_code=500, detail=str(e))



# required columns in csv dataset
REQUIRED_COLUMNS = [
    "city", "locality", "property_type",
    "bhk", "area_sqft", "bathrooms",
    "floor", "total_floors",
    "property_age_years", "furnishing",
    "parking_spaces", "has_lift",
    "gated_community", "metro_distance_km",
    "hospital_distance_km", "school_distance_km",
    "amenity_score"
]


@app.post("/predict-csv")
async def predict_csv(file: UploadFile = File(...)):

    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a valid CSV file."
        )

    try:
        contents = await file.read()

        if not contents:
            raise HTTPException(
                status_code=400,
                detail="Uploaded CSV is empty."
            )

        if len(contents) > 10 * 1024 * 1024:
            raise HTTPException(
                status_code=413,
                detail="CSV file must be smaller than 10 MB."
            )

        df = pd.read_csv(io.BytesIO(contents))

        if df.empty:
            raise HTTPException(
                status_code=400,
                detail="CSV contains no records."
            )

        missing_columns = [
            col for col in REQUIRED_COLUMNS
            if col not in df.columns
        ]

        if missing_columns:
            raise HTTPException(
                status_code=400,
                detail={
                    "message": "Missing required columns",
                    "missing_columns": missing_columns
                }
            )

        X = df[REQUIRED_COLUMNS].copy()

        current_prices = price_model.predict(X)
        prices_6m = trend_6m_model.predict(X)
        prices_12m = trend_12m_model.predict(X)
        trends = trend_classifier.predict(X)

        df["predicted_current_price_inr"] = current_prices.round(2)
        df["predicted_price_6m_inr"] = prices_6m.round(2)
        df["predicted_price_12m_inr"] = prices_12m.round(2)
        df["predicted_trend_12m"] = trends

        df["growth_6m_percent"] = (
            (prices_6m - current_prices) / current_prices * 100
        ).round(2)

        df["growth_12m_percent"] = (
            (prices_12m - current_prices) / current_prices * 100
        ).round(2)

        output = io.BytesIO()
        output.write(df.to_csv(index=False).encode("utf-8-sig"))
        output.seek(0)

        return StreamingResponse(
            output,
            media_type="text/csv",
            headers={
                "Content-Disposition":
                'attachment; filename="house_predictions.csv"'
            }
        )

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"CSV prediction failed: {str(e)}"
        )

@app.post("/analyze-csv")
async def analyze_csv(file: UploadFile = File(...)):

    # Validate file
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a valid CSV file."
        )

    try:
        contents = await file.read()

        if not contents:
            raise HTTPException(400, "CSV file is empty.")

        if len(contents) > 10 * 1024 * 1024:
            raise HTTPException(413, "Maximum file size is 10 MB.")

        # Read prediction CSV
        df = pd.read_csv(io.BytesIO(contents))

        if df.empty:
            raise HTTPException(400, "No records found.")

        # Required prediction columns
        required_columns = [
            "city",
            "locality",
            "predicted_current_price_inr",
            "predicted_price_6m_inr",
            "predicted_price_12m_inr",
            "predicted_trend_12m",
            "growth_6m_percent",
            "growth_12m_percent"
        ]

        missing = [
            col for col in required_columns
            if col not in df.columns
        ]

        if missing:
            raise HTTPException(
                status_code=400,
                detail={
                    "message": "This is not a prediction output CSV.",
                    "missing_columns": missing
                }
            )

        # Validate numeric columns
        numeric_columns = [
            "predicted_current_price_inr",
            "predicted_price_6m_inr",
            "predicted_price_12m_inr",
            "growth_6m_percent",
            "growth_12m_percent"
        ]

        for col in numeric_columns:
            df[col] = pd.to_numeric(df[col], errors="coerce")

        if df[numeric_columns].isna().any().any():
            raise HTTPException(
                status_code=400,
                detail="CSV contains invalid or missing numeric values."
            )

        if (df["predicted_current_price_inr"] <= 0).any():
            raise HTTPException(
                status_code=400,
                detail="Current predicted prices must be positive."
            )

        # Trend distribution
        trends = df["predicted_trend_12m"].astype(str).str.strip().str.lower()

        trend_distribution = {
            "rising": int((trends == "rising").sum()),
            "stable": int((trends == "stable").sum()),
            "falling": int((trends == "falling").sum())
        }

        # Highest and lowest growth
        best = df.loc[df["growth_12m_percent"].idxmax()]
        worst = df.loc[df["growth_12m_percent"].idxmin()]

        # Final summary
        summary = {
            "status": "success",
            "total_properties": int(len(df)),

            "average_predicted_price_inr": round(
                float(df["predicted_current_price_inr"].mean()), 2
            ),

            "average_predicted_price_6m_inr": round(
                float(df["predicted_price_6m_inr"].mean()), 2
            ),

            "average_predicted_price_12m_inr": round(
                float(df["predicted_price_12m_inr"].mean()), 2
            ),

            "average_growth_6m_percent": round(
                float(df["growth_6m_percent"].mean()), 2
            ),

            "average_growth_12m_percent": round(
                float(df["growth_12m_percent"].mean()), 2
            ),

            "trend_distribution": trend_distribution,

            "highest_growth_property": {
                "city": str(best["city"]),
                "locality": str(best["locality"]),
                "growth_percent": round(
                    float(best["growth_12m_percent"]), 2
                )
            },

            "lowest_growth_property": {
                "city": str(worst["city"]),
                "locality": str(worst["locality"]),
                "growth_percent": round(
                    float(worst["growth_12m_percent"]), 2
                )
            }
        }

        return summary

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"CSV analysis failed: {str(e)}"
        )
