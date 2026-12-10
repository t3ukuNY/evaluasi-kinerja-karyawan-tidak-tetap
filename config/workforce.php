<?php

return [
    'regions' => array_map(fn (int $number) => "Regional {$number}", range(1, 8)),
];
