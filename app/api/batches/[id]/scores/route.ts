import { NextRequest } from "next/server";
import { ScoreController } from "@/controllers/scores/score.controllers";

/** The batch score board. Every student in the batch is returned with every
 *  module they are enrolled in at the batch's levels; a module without a score
 *  comes back with `score: null` so the admin can see what is outstanding. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return ScoreController.getBatchScores(request, { params });
}
