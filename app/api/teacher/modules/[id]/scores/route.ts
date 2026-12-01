import { NextRequest } from "next/server";
import { ScoreController } from "@/controllers/scores/score.controllers";

/** Scores for one module. GET lists every student this teacher can score in
 *  it; PUT publishes or updates one student's score and notifies them. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return ScoreController.getModuleScores(request, { params });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return ScoreController.setScore(request, { params });
}
