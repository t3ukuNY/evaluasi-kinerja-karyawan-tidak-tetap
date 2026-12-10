<?php

test('workspace requires login', function () {
    $response = $this->get(route('home'));

    $response->assertRedirect(route('login'));
});
