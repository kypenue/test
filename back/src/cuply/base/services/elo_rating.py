class EloRatingService:
    INITIAL_RATING = 950
    MIN_RATING = 250

    @staticmethod
    def calculate_expected_score(player_rating: float, opponent_rating: float) -> float:
        return 1 / (1 + 10 ** ((opponent_rating - player_rating) / 400))

    @staticmethod
    def get_k_factor(rating: float) -> int:
        if rating <= 1800:
            return 40
        elif rating <= 2100:
            return 20
        elif rating <= 2400:
            return 10
        else:
            return 5

    @staticmethod
    def update_rating(current_rating: float, score: float, expected: float) -> float:
        k = EloRatingService.get_k_factor(current_rating)
        new_rating = current_rating + k * (score - expected)
        # rating cant be lower than MIN_RATING
        return max(new_rating, EloRatingService.MIN_RATING)

    @classmethod
    def _finalize_pair(
            cls,
            old_a: float,
            old_b: float,
            raw_a: float,
            raw_b: float,
    ) -> tuple[float, float]:
        """
        Применяет нижнюю границу рейтинга и не даёт сопернику получить
        больше очков, чем реально потерял игрок, упёршийся в минимум.
        """
        new_a = max(raw_a, cls.MIN_RATING)
        new_b = max(raw_b, cls.MIN_RATING)

        if raw_a < cls.MIN_RATING and new_b > old_b:
            actual_loss_a = max(0.0, old_a - new_a)
            new_b = old_b + min(new_b - old_b, actual_loss_a)

        if raw_b < cls.MIN_RATING and new_a > old_a:
            actual_loss_b = max(0.0, old_b - new_b)
            new_a = old_a + min(new_a - old_a, actual_loss_b)

        return new_a, new_b

    @classmethod
    def update_ratings_for_match(
            cls,
            player_a_rating: float,
            player_b_rating: float,
            player_a_score: float  # 1.0 - win, 0.5 - draw, 0.0 - lost
    ) -> tuple[float, float]:
        if player_a_score == 1:
            player_b_score = 0
        elif player_a_score == 0:
            player_b_score = 1
        else:
            player_b_score = 0.5

        expected_a = cls.calculate_expected_score(player_a_rating, player_b_rating)
        expected_b = cls.calculate_expected_score(player_b_rating, player_a_rating)

        k_a = cls.get_k_factor(player_a_rating)
        k_b = cls.get_k_factor(player_b_rating)

        raw_a = player_a_rating + k_a * (player_a_score - expected_a)
        raw_b = player_b_rating + k_b * (player_b_score - expected_b)

        return cls._finalize_pair(
            player_a_rating,
            player_b_rating,
            raw_a,
            raw_b,
        )

    @classmethod
    def update_ratings_for_outcome_change(
            cls,
            player_a_rating: float,
            player_b_rating: float,
            old_player_a_score: float,
            new_player_a_score: float,
    ) -> tuple[float, float]:
        """
        Поправка рейтинга при исправлении уже учтённого результата, для
        которого нет сохранённой истории начисления (матчи, закрытые до
        появления журнала изменений рейтинга). Меняем только разницу между
        старым и новым исходом, а не начисляем результат заново.
        """
        k_a = cls.get_k_factor(player_a_rating)
        k_b = cls.get_k_factor(player_b_rating)

        delta_a = k_a * (new_player_a_score - old_player_a_score)
        delta_b = k_b * (old_player_a_score - new_player_a_score)

        return cls._finalize_pair(
            player_a_rating,
            player_b_rating,
            player_a_rating + delta_a,
            player_b_rating + delta_b,
        )
