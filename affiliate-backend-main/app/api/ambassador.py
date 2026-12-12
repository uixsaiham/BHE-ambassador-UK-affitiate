from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from app.core.database import get_db
from app import crud, models, schemas
from app.api.auth import get_current_user

router = APIRouter(prefix="/ambassador", tags=["ambassador"])

@router.get("/stats", response_model=schemas.AmbassadorStats)
def get_stats(current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    return crud.get_ambassador_dashboard_stats(db, user_id=current_user.id)


@router.post("/referrals", response_model=schemas.ReferralResponse, status_code=status.HTTP_201_CREATED)
def submit_referral(
    referral_in: schemas.ReferralCreate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # A suspended account cannot submit new referrals. Checked here as well as in
    # crud.create_referral so the refusal happens before any work is done.
    if getattr(current_user, "suspended", False):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=crud._suspension_message(current_user),
        )
    # GDPR: an ambassador is sharing a third party's personal data — they must
    # confirm they have that person's permission before we accept the referral.
    if not referral_in.referrer_consent:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please confirm you have this person's permission to share their details.",
        )
    return crud.create_referral(db, referral=referral_in, referrer_id=current_user.id)


@router.get("/referrals", response_model=List[schemas.ReferralResponse])
def get_user_referrals(current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    return crud.get_referrals_by_user(db, user_id=current_user.id)


@router.post("/payouts", response_model=schemas.PayoutResponse, status_code=status.HTTP_201_CREATED)
def request_payout(
    payout_in: schemas.PayoutCreate,
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return crud.create_payout_request(db, payout=payout_in, user_id=current_user.id)


@router.get("/payouts", response_model=List[schemas.PayoutResponse])
def get_user_payouts(current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    return crud.get_payouts_by_user(db, user_id=current_user.id)


@router.get("/transactions", response_model=List[schemas.TransactionResponse])
def get_user_transactions(current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    return crud.get_transactions_by_user(db, user_id=current_user.id)


@router.get("/giftcard-brands")
def get_giftcard_brands(current_user: models.User = Depends(get_current_user)):
    """Live gift-card brand catalogue for the wallet picker (cached ~10 min).
    Returns [] if the gift-card provider isn't configured — the wallet then just
    shows the generic gift-card option."""
    from app.integrations.payout_provider import list_giftcard_brands
    return list_giftcard_brands()
