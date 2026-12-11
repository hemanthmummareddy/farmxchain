package com.farmxchain.service;

import com.farmxchain.model.Order;
import com.farmxchain.repository.OrderRepository;
import com.farmxchain.repository.ProductRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

    @Mock
    private OrderRepository orderRepository;

    @Mock
    private ProductRepository productRepository;

    @InjectMocks
    private OrderService orderService;

    private Order order;

    @BeforeEach
    void setUp() {
        order = new Order();
        order.setFarmerUniqueId("farmer-123");
        order.setStatus("pending");
        when(orderRepository.findByIdForUpdate(42L)).thenReturn(Optional.of(order));
    }

    @Test
    void acceptsPendingOrderAndPersistsCanonicalStatus() {
        when(orderRepository.save(any(Order.class))).thenAnswer(invocation -> invocation.getArgument(0));

        Order updated = orderService.updateStatus(42L, "accepted", "farmer-123");

        assertEquals("ACCEPTED", updated.getStatus());
        verify(orderRepository).save(order);
    }

    @Test
    void rejectsUpdateFromFarmerWhoDoesNotOwnOrder() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> orderService.updateStatus(42L, "ACCEPTED", "another-farmer")
        );

        assertEquals(403, exception.getStatusCode().value());
        verify(orderRepository, never()).save(any(Order.class));
    }

    @Test
    void rejectsRepeatedAcceptanceAndDoesNotSaveAgain() {
        order.setStatus("accepted");

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> orderService.updateStatus(42L, "ACCEPTED", "farmer-123")
        );

        assertEquals(409, exception.getStatusCode().value());
        verify(orderRepository, never()).save(any(Order.class));
    }

    @Test
    void requiresAcceptedStatusBeforeDelivery() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> orderService.updateStatus(42L, "DELIVERED", "farmer-123")
        );

        assertEquals(409, exception.getStatusCode().value());
        verify(orderRepository, never()).save(eq(order));
    }
}
